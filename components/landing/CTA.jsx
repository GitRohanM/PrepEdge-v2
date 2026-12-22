export function CTA({ onSeat }) {
  return (
    <section className="empty-chair" aria-labelledby="chair-title">
      <div className="wrap">
        <h2 id="chair-title">The chair is empty.</h2>
        <button type="button" className="ink-button light-button" onClick={onSeat}>Take a seat</button>
      </div>
    </section>
  );
}
