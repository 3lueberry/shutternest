"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function Modal({
  title, onClose, children, tools, footer, media = false, dismissOutside = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  tools?: ReactNode;
  footer?: ReactNode;
  media?: boolean;
  dismissOutside?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const startedOutside = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={media ? "modal media-modal" : "modal"}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onPointerDown={(event) => { startedOutside.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (dismissOutside && startedOutside.current && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-inner">
        <header className="modal-header">
          <h2 id={titleId} className={media ? "visually-hidden" : ""}>{title}</h2>
          <div className="modal-tools">
            {tools}
            <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </dialog>
  );
}
