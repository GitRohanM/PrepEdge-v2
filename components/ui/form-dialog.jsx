'use client';

import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { DemoNote } from '@/components/demo/DemoNote';
import { DEMO } from '@/lib/demo/mode';

/**
 * A button that opens a short form. onSubmit saves it, and throws an Error to keep
 * the form open with that message. onCancel runs when it closes without being sent. `done` replaces the button once nothing is left to do.
 */
export function FormDialog({ trigger, triggerClass = 'ink-button', triggerLabel, title, description, action, busyAction = 'Saving…', onSubmit, onCancel, done, children }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const after = useRef(null);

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
          onCloseAutoFocus={event => { if (after.current) { event.preventDefault(); after.current.focus(); } }}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <DemoNote />
          <form onSubmit={submit}>
            <fieldset disabled={saving}>{children}</fieldset>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div>
              <button type="submit" className="ink-button" disabled={saving || DEMO}>{saving ? busyAction : action}</button>
              <Dialog.Close className="ink-button outline-button" disabled={saving}>Cancel</Dialog.Close>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
