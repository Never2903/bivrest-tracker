import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Star } from '../skills/CrownVisuals';

interface DialogProps {
  title: string;
  description?: string;
  eyebrow?: string;
  wide?: boolean;
  drawer?: boolean;
  className?: string;
  style?: CSSProperties;
  emblem?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export function Dialog({ title, description, eyebrow, wide, drawer, className, style, emblem, onClose, children }: DialogProps) {
  const id = useId();
  const reference = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = reference.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => dialog.close();
  }, []);

  return createPortal(
    <dialog ref={reference} aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      style={style}
      className={cn('surface-dialog', wide && 'surface-dialog-wide', drawer && 'surface-dialog-drawer', className)}>
      <div className="dialog-body">
        <header className="dialog-header">
          <div className="flex min-w-0 items-start gap-2">
            {emblem ?? <Star className="dialog-atlas-star" />}
            <div className="min-w-0">
              {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
              <h2 id={`${id}-title`} className="break-words text-xl font-semibold">{title}</h2>
              {description && <p id={`${id}-description`} className="secondary mt-1 break-words text-sm">{description}</p>}
            </div>
          </div>
          <button type="button" className="action-icon" aria-label="Закрыть окно" onClick={onClose}><X aria-hidden="true" size={18} /></button>
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
