"use client";
import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { t } from "@/i18n";
import "./dialogs.css";

type Props = {
  title: string;
  onClose: () => void;
  /** Something is being made. A click beside the sheet must not throw that away. */
  busy?: boolean;
  children: ReactNode;
  className?: string;
};

/** A sheet in the middle of the screen, or at the bottom of a phone. Escape and a click beside it close it. */
export function Dialog({ title, onClose, busy = false, children, className = "" }: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** The pointer went down beside the sheet. Letting go there after selecting some text is no click beside it. */
  const beside = useRef(false);
  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    // It begins with its title, not with the way out.
    heading.current?.focus();
  }, []);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same
    <dialog
      ref={dialog}
      className={`dialog ${className}`}
      aria-labelledby={id}
      onClose={onClose}
      onPointerDown={(event) => {
        beside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (beside.current && !busy && event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="dialog-inner">
        <header>
          <h2 id={id} ref={heading} tabIndex={-1}>
            {title}
          </h2>
          <button type="button" className="icon-button" aria-label={t("Close")} onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Progress({ share, text, onCancel }: { share: number; text: string; onCancel: () => void }) {
  return (
    <div className="progress">
      <progress value={share} max={1} aria-label={t("Progress")} />
      <p role="status">{text}</p>
      <button type="button" className="btn" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
