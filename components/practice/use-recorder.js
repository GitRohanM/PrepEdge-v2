'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { prepareLiveWords, startLiveWords } from './live-words';
import { fetchWithSession } from '@/lib/fetch-with-session';

const MAX_SECONDS = 300;
// Safari records MP4. Chrome, Edge and Firefox record WebM.
const FORMATS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

/**
 * Records one spoken answer and turns it into text.
 * status: idle → asking → recording → transcribing → idle
 * `words` is a rough live preview, when `live` is on. The transcript replaces it.
 * `wordsProblem` explains why there are none. When `soon` comes on, the student is about to speak, so live
 * words are made ready once. Most answers need one recording, and every connection counts toward an hourly
 * limit, so for another one call `getReady` when they reach for the button.
 * `onRecording` gets { audio, seconds, levels } once its words are in the answer, so the student can hear it again.
 */
export function useRecorder({ onText, onRecording, live = false, soon = false }) {
  const [status, setStatus] = useState('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [failedAudio, setFailedAudio] = useState(null);
  const [words, setWords] = useState('');
  const [wordsProblem, setWordsProblem] = useState('');
  const active = useRef(null); // { stream, recorder, context, analyser, preview }
  const ready = useRef(null); // live words for the next recording
  const alive = useRef(true);
  const upload = useRef(null);
  const exit = useRef(null); // resolves after the transcript has reached the draft
  const latest = useRef({ onText, onRecording });
  useEffect(() => { latest.current = { onText, onRecording }; });

  const release = useCallback(() => {
    const { stream, context, preview } = active.current || {};
    preview?.stop();
    stream?.getTracks().forEach(track => track.stop());
    context?.close().catch(() => {});
    active.current = null;
  }, []);

  const transcribe = useCallback(async recording => {
    const { audio } = recording;
    setStatus('transcribing');
    setFailedAudio(null);
    setError('');
    const controller = upload.current = new AbortController();
    // An offline connection must not leave Save and leave waiting indefinitely.
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const form = new FormData();
      form.append('audio', audio, audio.type.startsWith('audio/mp4') ? 'recording.mp4' : 'recording.webm');
      const response = await fetchWithSession('/api/interviews/transcribe', { method: 'POST', credentials: 'include', body: form, signal: controller.signal });
      const data = await response.json();
      if (!alive.current) return;
      if (!data.success || !data.text) throw new Error(data.message);
      setWords('');
      const saved = latest.current.onText(data.text);
      latest.current.onRecording?.(recording);
      exit.current?.(saved);
    } catch (problem) {
      if (!alive.current) return;
      setFailedAudio(recording);
      setError(controller.signal.aborted ? 'Transcription timed out. Your recording is still here.'
        : problem.message || 'We couldn’t turn that into text. Try again, or type your answer.');
      exit.current?.(false);
    } finally {
      clearTimeout(timeout);
      upload.current = null;
    }
    exit.current = null;
    setStatus('idle');
  }, []);

  const stop = useCallback(() => {
    if (active.current?.recorder.state === 'recording') active.current.recorder.stop();
  }, []);

  // A stop event delivers the final audio chunk asynchronously. Never start a second upload.
  function finishRecording() {
    return new Promise(resolve => {
      exit.current = resolve;
      stop();
    });
  }

  function discardRecording() {
    setFailedAudio(null);
    setWords('');
    setError('');
  }

  async function start() {
    setError('');
    setFailedAudio(null);
    setWords('');
    setWordsProblem('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser can’t record sound. Type your answer instead.');
      return;
    }
    setStatus('asking');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (problem) {
      if (!alive.current) return;
      setStatus('idle');
      setError(problem.name === 'NotFoundError' ? 'No microphone was found. Connect one, or type your answer.'
        : 'The microphone is blocked. Allow it in your browser’s site settings, or type your answer.');
      return;
    }
    // The student may have left while the browser was asking for permission.
    if (!alive.current) return stream.getTracks().forEach(track => track.stop());

    try {
      const mimeType = FORMATS.find(format => MediaRecorder.isTypeSupported(format));
      const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 32000 });
      const chunks = [], levels = [];
      let started;
      recorder.ondataavailable = event => {
        if (!event.data.size) return;
        chunks.push(event.data);
        levels.push(level());
        active.current?.preview?.send(event.data);
      };
      recorder.onstop = () => {
        const seconds = (performance.now() - started) / 1000;
        release();
        if (alive.current) transcribe({ audio: new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }), seconds, levels });
      };
      active.current = { stream, recorder };
      if (typeof AudioContext !== 'undefined') {
        const context = new AudioContext();
        context.resume?.().catch(() => {}); // some browsers start it paused, which leaves the meter flat
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        Object.assign(active.current, { context, analyser });
      }
      recorder.start(100); // small pieces, so live words don't wait for a big one to fill up
      started = performance.now();
      setSeconds(0);
      setStatus('recording');
      if (live) active.current.preview = startLiveWords({
        type: recorder.mimeType || mimeType || '', track: stream.getAudioTracks()[0], ready: ready.current,
        onWords: heard => { setWords(heard); setWordsProblem(''); }, onProblem: setWordsProblem,
      });
      ready.current = null; // each recording needs its own
    } catch {
      stream.getTracks().forEach(track => track.stop());
      active.current = null;
      setStatus('idle');
      setError('Recording didn’t start. Try again, or type your answer.');
    }
  }

  /** Uses the live preview when the recording could not be transcribed. */
  function keepWords() {
    discardRecording();
    latest.current.onText(words);
    latest.current.onRecording?.(failedAudio);
  }

  /** Loudness from 0 to 1, read by the voice meter while recording. */
  const level = useCallback(() => {
    const analyser = active.current?.analyser;
    if (!analyser) return 0;
    const samples = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(samples);
    const power = samples.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0) / samples.length;
    return Math.min(1, Math.sqrt(power) * 4);
  }, []);

  const prepare = live && soon;
  const getReady = useCallback(() => {
    // One that closed unused can be opened again. When our server refused one, asking again would not help.
    if (prepare && !active.current && (!ready.current || ready.current.state() === 'closed')) ready.current = prepareLiveWords();
  }, [prepare]);
  useEffect(() => {
    if (!prepare) return;
    getReady();
    return () => { ready.current?.stop(); ready.current = null; };
  }, [prepare, getReady]);

  useEffect(() => {
    if (status !== 'recording') return;
    const clock = setInterval(() => setSeconds(now => now + 1), 1000);
    return () => clearInterval(clock);
  }, [status]);

  useEffect(() => {
    if (status === 'recording' && seconds >= MAX_SECONDS) stop();
  }, [status, seconds, stop]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      exit.current = null;
      upload.current?.abort();
      if (active.current?.recorder.state === 'recording') active.current.recorder.stop();
      release();
    };
  }, [release]);

  return {
    status, seconds, error, words, wordsProblem, getReady, start, stop, level, finishRecording, discardRecording,
    keepWords: failedAudio && words ? keepWords : null, retry: failedAudio && (() => transcribe(failedAudio)),
  };
}
