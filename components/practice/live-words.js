import { sendJson } from '@/lib/send-json';

/*
 * A rough, live preview of what the student is saying. It never becomes the answer by
 * itself: the recording is transcribed properly afterwards, whatever happens here.
 *
 * 1. Deepgram gets the same small pieces of sound that the recorder makes. The connection is made early.
 * 2. If that fails, the browser's own speech service listens to the recorder's microphone.
 * 3. If both fail, `onProblem` runs, so the page never just stays empty.
 */

// The European address. From India the first words arrive about 0.4 seconds sooner than through the American one.
const DEEPGRAM = 'wss://api.eu.deepgram.com/v1/listen?';
const CONNECT_MS = 6000;
const QUIET_MS = 8000;
const STILL_HERE_MS = 4000; // Deepgram hangs up after 10 seconds without sound or a message
const UNUSED_MS = 120000; // a student who thinks for longer connects when they start to speak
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

/**
 * One connection to Deepgram, for one recording. Connecting takes a second or two, so it can be opened
 * while the student still reads the question. It sends no sound before the recording starts.
 */
function connectToDeepgram() {
  let socket;
  let state = 'open'; // then 'closed', or 'refused' when our server has no pass to give
  let listener; // set when the recording starts
  let finished = '';
  let stillHere;
  const waiting = []; // sound recorded before the connection opens. The first piece describes the format.

  function stop(reason = 'closed') {
    if (state !== 'open') return;
    state = reason;
    [connecting, unused].forEach(clearTimeout);
    clearInterval(stillHere);
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'CloseStream' }));
    socket?.close();
  }
  function fail(reason) {
    if (state !== 'open') return;
    stop(reason);
    listener?.onFail();
  }
  const connecting = setTimeout(fail, CONNECT_MS);
  const unused = setTimeout(stop, UNUSED_MS);

  sendJson('/api/interviews/live-token', 'POST', {}).then(({ token }) => {
    if (state !== 'open') return;
    // mip_opt_out keeps the sound out of Deepgram's training data.
    const settings = new URLSearchParams({ model: 'nova-3', language: language(), interim_results: 'true', smart_format: 'true', mip_opt_out: 'true' });
    socket = new WebSocket(DEEPGRAM + settings, ['bearer', token]);
    socket.onopen = () => {
      clearTimeout(connecting);
      if (waiting.length) waiting.splice(0).forEach(piece => socket.send(piece));
      else stillHere = setInterval(() => socket.send(JSON.stringify({ type: 'KeepAlive' })), STILL_HERE_MS);
    };
    socket.onmessage = event => {
      const result = JSON.parse(event.data);
      const text = result.type === 'Results' && result.channel?.alternatives?.[0]?.transcript;
      if (state !== 'open' || !text) return;
      listener?.onText(join(finished, text));
      if (result.is_final) finished = join(finished, text);
    };
    socket.onclose = () => fail();
  }).catch(() => fail('refused'));

  return {
    state: () => state,
    stop: () => stop(),
    listen(callbacks) {
      listener = callbacks;
      clearTimeout(unused);
    },
    send(piece) {
      if (state !== 'open') return;
      clearInterval(stillHere);
      if (socket?.readyState === WebSocket.OPEN) socket.send(piece);
      else waiting.push(piece);
    },
  };
}

/** Gets live words ready before the student speaks. Give the result to startLiveWords, or call its stop(). */
export function prepareLiveWords() {
  const streams = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm') && typeof WebSocket !== 'undefined';
  return streams ? connectToDeepgram() : null;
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
 * `ready` comes from prepareLiveWords, and saves the time it takes to connect.
 */
export function startLiveWords({ type, track, ready, onWords, onProblem }) {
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

  // If our server had no pass a moment ago, asking again would only cost the first words.
  if (canStream(type) && ready?.state() !== 'refused') {
    service = ready?.state() === 'open' ? ready : connectToDeepgram();
    service.listen({ onText, onFail: fallBack });
  } else {
    ready?.stop();
    fallBack();
  }

  return {
    send: piece => service?.send?.(piece),
    stop() { clearTimeout(quiet); service?.stop(); },
  };
}
