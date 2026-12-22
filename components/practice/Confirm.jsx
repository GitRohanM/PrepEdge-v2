'use client';

import * as Dialog from '@radix-ui/react-dialog';

export function Confirm({ title, text, action, onConfirm, onClose }) {
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="practice-mask" />
        <Dialog.Content className="room-theme practice-dialog" role="alertdialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{text}</Dialog.Description>
          <div>
            <button type="button" className="ink-button" onClick={() => { onClose(); onConfirm(); }}>{action}</button>
            <Dialog.Close className="ink-button outline-button">Cancel</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
