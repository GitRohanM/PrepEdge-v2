import './SpringCheck.css';

/**
 * A task to tick off: the box fills with a small bounce, the tick draws itself, and a line goes through the words.
 * It is a normal checkbox underneath.
 * Shortened from SpringCheck of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function SpringCheck({ label, checked, onChange }) {
  return (
    <label className="spring-check">
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
      <span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5.5 12.5 10 17l8.5-9.5" pathLength="1" /></svg></span>
      <span>{label}</span>
    </label>
  );
}
