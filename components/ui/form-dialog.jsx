'use client';

import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { DemoNote } from '@/components/demo/DemoNote';
import { DEMO, problemClass } from '@/lib/demo/mode';

/**
 * A button that opens a short form. onSubmit saves it, and throws an Error to keep
 * the form open with that message. `danger` is for something that can't be undone. onCancel runs when it closes without being sent. `done` replaces the button once nothing is left to do.
 */
export function FormDialog({ trigger, triggerClass = 'ink-button', triggerLabel, title, description, action, busyAction = 'Saving…', onSubmit, onCancel, done, danger, children }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const after = useRef(null);
  const cancel = useRef(null);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await onSubmit();
      setOpen(false);
    } catch (problem) {
      setError(problem.message);
    }
    setSaving(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={next => { 
      if (saving) return;
      setOpen(next);
      setError('');
      if (!next) onCancel?.();
     }}>
      {done ? <p className="form-done" ref={after} tabIndex={-1}>{done}</p> : <Dialog.Trigger className={triggerClass} aria-label={triggerLabel}>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="practice-mask" />
        <Dialog.Content className="room-theme practice-dialog form-dialog"
          onOpenAutoFocus={event => { if (danger && !children) { event.preventDefault(); cancel.current.focus(); } }}
          onCloseAutoFocus={event => { if (after.current) { event.preventDefault(); after.current.focus(); } }}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <DemoNote />
          <form onSubmit={submit}>
            <fieldset disabled={saving}>{children}</fieldset>
            {error && <p className={problemClass(error)} role="alert">{error}</p>}
            <div>
              <button type="submit" className="ink-button" data-danger={danger} disabled={saving || DEMO}>{saving ? busyAction : action}</button>
              <Dialog.Close ref={cancel} className="ink-button outline-button" disabled={saving}>Cancel</Dialog.Close>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
