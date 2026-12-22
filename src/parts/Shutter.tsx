"use client";

const around = 2 * Math.PI * 45;

/** The round button that takes the picture. While it does, the ring fills up. */
export function Shutter({ share, onPress, label = "Take the picture", disabled = false, small = false }: { share: number | null; onPress: () => void; label?: string; disabled?: boolean; small?: boolean }) {
  const busy = share !== null;
  return (
    <button type="button" className={`shutter ${small ? "shutter-small" : ""}`} onClick={onPress} disabled={disabled} aria-busy={busy} aria-disabled={busy || undefined}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="shutter-ring" cx="50" cy="50" r="45" />
        {busy ? <circle className="shutter-share" cx="50" cy="50" r="45" strokeDasharray={around} strokeDashoffset={around * (1 - share)} /> : null}
        <circle className="shutter-disc" cx="50" cy="50" r="35" />
      </svg>
      <span>{busy ? "Developing" : label}</span>
    </button>
  );
}
