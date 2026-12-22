import Image from 'next/image';

export function Voice() {
  return (
    <section className="room-split voice" aria-labelledby="voice-title">
      <Image src="/landing/room/microphone.webp" width={1400} height={1050} unoptimized alt="Close-up of the yellow foam microphone" />
      <div className="room-copy">
        <h2 id="voice-title">Say it out loud, or type it.</h2>
        <p>Record your answer and check the transcript before you submit. If you would rather type, you get the same questions and the same feedback.</p>
      </div>
    </section>
  );
}
