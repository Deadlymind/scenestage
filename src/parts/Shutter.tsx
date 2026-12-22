"use client";

const around = 2 * Math.PI * 45;
type Props = {
  /** How much of the picture is done, or null while none is being taken. */
  share: number | null;
  /** Why no picture can be taken yet. Its light is off for as long. */
  waiting?: string;
  onPress: () => void;
  /** Offers a way out when a picture takes long. */
  onCancel?: () => void;
};

/** The round button that takes the picture. While it does, the ring fills up. */
export function Shutter({ share, waiting, onPress, onCancel }: Props) {
  const busy = share !== null;
  return (
    <div className="shutter-place">
      <button type="button" className="shutter" onClick={busy || waiting ? undefined : onPress} aria-busy={busy} aria-disabled={busy || Boolean(waiting) || undefined} title={busy ? undefined : waiting}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="shutter-ring" cx="50" cy="50" r="45" />
          {busy ? <circle className="shutter-share" cx="50" cy="50" r="45" strokeDasharray={around} strokeDashoffset={around * (1 - share)} /> : null}
          <circle className="shutter-disc" cx="50" cy="50" r="35" />
        </svg>
        <span>{busy ? "Developing" : "Take the picture"}</span>
      </button>
      {busy && onCancel ? (
        <button type="button" className="shutter-cancel" onClick={onCancel}>
          Cancel
        </button>
      ) : null}
    </div>
  );
}
