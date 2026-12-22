import { sendJson } from '@/lib/send-json';

/*
 * A rough, live preview of what the student is saying. It never becomes the answer by
 * itself: the recording is transcribed properly afterwards, whatever happens here.
 *
 * 1. Deepgram gets the same small pieces of sound that the recorder makes.
 * 2. If that fails, the browser's own speech service listens to the recorder's microphone.
 * 3. If both fail, `onProblem` runs, so the page never just stays empty.
 */

const CONNECT_MS = 6000;
const QUIET_MS = 8000;
const ENGLISH = ['en', 'en-US', 'en-GB', 'en-AU', 'en-NZ', 'en-IN', 'en-CA'];
const language = () => ENGLISH.includes(navigator.language) ? navigator.language : 'en-IN'; // the transcript is English too
const join = (...parts) => parts.map(part => part.trim()).filter(Boolean).join(' ');

// Deepgram can read a WebM recording while it is still being made, but not an MP4 one.
const canStream = type => type.startsWith('audio/webm');

// Only browsers that can listen to the recorder's own microphone track are safe. Elsewhere speech
// recognition opens the microphone again and can silence the recording. Browsers gained `available`
// with or after that ability. Some, such as Edge, have it and still return nothing.
const canUseBrowser = () => typeof window.SpeechRecognition?.available === 'function';

export const canShowLiveWords = () => canUseBrowser()
  || (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm') && typeof WebSocket !== 'undefined');

/** Both services share this shape: { send?(blob), stop() }. onFail runs at most once. */
function streamToDeepgram({ onText, onFail }) {
  let socket;
  let done = false;
  let finished = '';
  const waiting = []; // sound recorded before the connection opens. The first piece describes the format.

  function stop() {
    done = true;
    clearTimeout(timer);
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'CloseStream' }));
    socket?.close();
  }
  function fail() {
    if (done) return;
    stop();
    onFail();
  }
  const timer = setTimeout(fail, CONNECT_MS);

  sendJson('/api/interviews/live-token', 'POST', {}).then(({ token }) => {
    if (done) return;
    // mip_opt_out keeps the sound out of Deepgram's training data.
    const settings = new URLSearchParams({ model: 'nova-3', language: language(), interim_results: 'true', smart_format: 'true', mip_opt_out: 'true' });
    socket = new WebSocket('wss://api.deepgram.com/v1/listen?' + settings, ['bearer', token]);
    socket.onopen = () => {
      clearTimeout(timer);
      waiting.splice(0).forEach(piece => socket.send(piece));
    };
    socket.onmessage = event => {
      const result = JSON.parse(event.data);
      const text = result.type === 'Results' && result.channel?.alternatives?.[0]?.transcript;
      if (done || !text) return;
      onText(join(finished, text));
      if (result.is_final) finished = join(finished, text);
    };
    socket.onclose = fail;
  }).catch(fail);

  return { stop, send: piece => { if (socket?.readyState === WebSocket.OPEN) socket.send(piece); else if (!done) waiting.push(piece); } };
}

// These won't fix themselves during one answer. Others, such as silence, are worth another start.
const FINAL_ERRORS = ['not-allowed', 'service-not-allowed', 'network', 'audio-capture', 'language-not-supported'];

function listenInBrowser(track, { onText, onFail }) {
  let done = false;
  let finished = ''; // text from earlier listening sessions
  let current = '';
  let timer;
  let recognition;

  function fail() {
    if (done) return;
    done = true;
    onFail();
  }
  function listen() {
    try {
      if (!done && track.readyState === 'live') recognition.start(track);
    } catch {
      fail();
    }
  }
  try {
    recognition = new window.SpeechRecognition();
    recognition.lang = language();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = event => {
      if (done) return;
      current = join(...Array.from(event.results, result => result[0].transcript));
      onText(join(finished, current));
    };
    recognition.onerror = event => { if (FINAL_ERRORS.includes(event.error)) fail(); };
    // Browsers end a session after a pause. Start again until the recording stops.
    recognition.onend = () => {
      finished = join(finished, current);
      current = '';
      if (!done) timer = setTimeout(listen, 250);
    };
    listen();
  } catch {
    fail();
  }
  return { stop() { done = true; clearTimeout(timer); recognition?.abort(); } };
}

/**
 * Starts live words for one recording. Pass every recorded piece to send(), then call stop().
 * onWords gets everything heard so far. onProblem gets a reason to show while there are no words.
 */
export function startLiveWords({ type, track, onWords, onProblem }) {
  let service;
  let heard = ''; // kept from Deepgram if the browser has to take over
  let latest = '';
  const onText = text => {
    clearTimeout(quiet);
    latest = join(heard, text);
    onWords(latest);
  };
  const giveUp = () => {
    clearTimeout(quiet);
    onProblem('Live words aren’t available right now. You’re still being recorded.');
  };
  const fallBack = () => {
    heard = latest;
    if (canUseBrowser()) service = listenInBrowser(track, { onText, onFail: giveUp });
    else giveUp();
  };
  // A service can also accept the sound and simply return nothing.
  const quiet = setTimeout(() => onProblem('No live words yet. You’re still being recorded.'), QUIET_MS);

  if (canStream(type)) service = streamToDeepgram({ onText, onFail: fallBack });
  else fallBack();

  return {
    send: piece => service?.send?.(piece),
    stop() { clearTimeout(quiet); service?.stop(); },
  };
}
