'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import './VoiceNote.css';

const BARS = 48;
const SPEEDS = [1, 1.5, 2];
const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

/** The loudness of each bar. The loudest one fills the height, so a quiet voice is easy to see too. */
export function bars(levels = []) {
  const loudest = Math.max(...levels, 0.05);
  return Array.from({ length: BARS }, (_, i) => {
    const from = Math.floor(i * levels.length / BARS);
    const part = levels.slice(from, Math.max(from + 1, Math.floor((i + 1) * levels.length / BARS)));
    return Math.max(0.08, ...part.map(level => level / loudest));
  });
}

/**
 * Plays a recording that exists only in this page. `recording` is { audio, seconds, levels }; the length comes along
 * because browsers leave it out of the sound they record.
 * Shortened from Voice Note of Detent UI (detentui.com), see VoiceNote.LICENSE.md.
 */
export function VoiceNote({ recording, label }) {
  const { audio, levels } = recording;
  const seconds = Math.max(recording.seconds, 0.1);
  const player = useRef(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const sound = player.current;
    const url = URL.createObjectURL(audio);
    sound.src = url;
    // Two answers at the same time can't be understood.
    const quiet = event => { if (event.target !== sound) sound.pause(); };
    document.addEventListener('play', quiet, true);
    return () => {
      document.removeEventListener('play', quiet, true);
      sound.pause();
      URL.revokeObjectURL(url);
    };
  }, [audio]);

  function toggle() {
    if (playing) return player.current.pause();
    player.current.playbackRate = speed;
    // A pause right after the click also rejects, and that is not a problem.
    player.current.play()?.catch(problem => { if (problem.name !== 'AbortError') setFailed(true); });
  }
  function seek(to) {
    player.current.currentTime = to;
    setAt(to);
  }
  function faster() {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    player.current.playbackRate = next;
    setSpeed(next);
  }

  if (failed) return <p>This browser can’t play the recording of {label.toLowerCase()}.</p>;
  return (
    <div className="voice-note" role="group" aria-label={label}>
      <audio ref={player} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setAt(0); }}
        onTimeUpdate={event => setAt(Math.min(event.currentTarget.currentTime, seconds))} />
      <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>{playing ? <Pause size={20} fill="currentColor" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" />}</button>
      <div className="voice-note-wave">
        <div aria-hidden="true">{bars(levels).map((height, i) => <i key={i} className={i < at / seconds * BARS ? 'heard' : undefined} style={{ height: height * 100 + '%' }} />)}</div>
        <input type="range" aria-label="Position" aria-valuetext={`${clock(at)} of ${clock(seconds)}`} min={0} max={seconds} step={0.1} value={at} onChange={event => seek(Number(event.target.value))} />
      </div>
      <span aria-hidden="true">{clock(at || seconds)}</span>
      <button type="button" aria-label={`Speed ${speed} times`} onClick={faster}>{speed}×</button>
    </div>
  );
}

/** The recordings of one answer. Most answers have one. */
export function VoiceNotes({ recordings = [], label }) {
  return recordings.map((recording, i) => <VoiceNote key={i} recording={recording} label={recordings.length > 1 ? `${label}, part ${i + 1}` : label} />);
}
