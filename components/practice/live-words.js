/**
 * A rough, live preview of what the student is saying, from the browser's own speech tool.
 * It never becomes the answer by itself: the recording is transcribed properly afterwards.
 *
 * Only browsers that can listen to the recorder's own microphone track are used. Elsewhere,
 * such as Safari and phones, speech recognition opens the microphone again and can silence
 * the recording. Browsers gained `available` with or after that ability, so it marks the safe ones.
 */
export const canShowLiveWords = () => typeof window.SpeechRecognition?.available === 'function';

// These won't fix themselves during one answer. Others, such as silence, are worth another start.
const FINAL_ERRORS = ['not-allowed', 'service-not-allowed', 'network', 'audio-capture', 'language-not-supported'];

/** Calls onWords with everything heard so far. Returns a function that stops listening. */
export function listenForWords(track, onWords) {
  let stopped = false;
  let heard = ''; // finished text from earlier listening sessions
  let current = '';
  let timer;
  let recognition;
  try {
    recognition = new window.SpeechRecognition();
  } catch {
    return () => {}; // the preview is a bonus, so the recording carries on without it
  }
  recognition.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-IN'; // the transcript is English too
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = event => {
    if (stopped) return;
    current = Array.from(event.results, result => result[0].transcript.trim()).filter(Boolean).join(' ');
    onWords([heard, current].filter(Boolean).join(' '));
  };
  recognition.onerror = event => { if (FINAL_ERRORS.includes(event.error)) stopped = true; };
  // Browsers end a session after a pause. Start again until the recording stops.
  recognition.onend = () => {
    heard = [heard, current].filter(Boolean).join(' ');
    current = '';
    if (!stopped) timer = setTimeout(listen, 250);
  };

  function listen() {
    try {
      if (!stopped && track.readyState === 'live') recognition.start(track);
    } catch {
      stopped = true;
    }
  }
  listen();

  return () => {
    stopped = true;
    clearTimeout(timer);
    recognition.abort();
  };
}
