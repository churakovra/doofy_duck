import { useId, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { GameButton } from './GameButton';
import { useDialogKeyboard } from './useDialogKeyboard';

type Props = {
  open: boolean;
  container: RefObject<HTMLElement | null>;
  dialogRef: RefObject<HTMLElement | null>;
  title: string;
  closeLabel: string;
  onClose(): void;
  children: ReactNode;
  className?: string;
  backdropClassName?: string;
};

export function GameDialog({ open, container, dialogRef, title, closeLabel, onClose, children, className = '', backdropClassName = '' }: Props) {
  const headingId = useId();
  const backdropPressed = useRef(false);
  useDialogKeyboard(open, dialogRef, onClose);
  if (!open || !container.current) return null;

  return createPortal(<div className={`settings-backdrop ${backdropClassName}`.trim()}
    onPointerDown={(event) => {
      event.stopPropagation();
      backdropPressed.current = event.button === 0 && event.target === event.currentTarget;
    }}
    onPointerUp={(event) => {
      event.stopPropagation();
      backdropPressed.current &&= event.target === event.currentTarget;
    }}
    onPointerCancel={() => { backdropPressed.current = false; }}
    onClick={(event) => {
      const dismiss = backdropPressed.current && event.target === event.currentTarget;
      backdropPressed.current = false;
      if (dismiss) onClose();
    }}>
    <section ref={dialogRef} className={`settings-dialog ${className}`.trim()}
      role="dialog" aria-modal="true" aria-labelledby={headingId} tabIndex={-1}>
      <div className="settings-dialog-header">
        <h2 id={headingId}>{title}</h2>
        <GameButton variant="control" className="settings-close" aria-label={closeLabel} onClick={onClose}>×</GameButton>
      </div>
      {children}
    </section>
  </div>, container.current);
}
