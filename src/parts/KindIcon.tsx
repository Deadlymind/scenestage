// Silhouettes of the things that can stand on the set.
import type { Kind } from "@/stage/set";

const shapes: Record<Kind, string> = {
  bottle: "M13 3h6v5l3.4 4.6A4 4 0 0 1 23 15v13a1.5 1.5 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 9 28V15a4 4 0 0 1 .6-2.400L13 8z",
  can: "M10.500 3.500h11L23 6v20l-1.500 2.500h-11L9 26V6z",
  box: "M5 9.500 17 6l10 3v15.500L16.500 28 5 24.500z",
  phone: "M11 3h10a2.500 2.500 0 0 1 2.500 2.500v21A2.500 2.500 0 0 1 21 29H11a2.500 2.500 0 0 1-2.500-2.500v-21A2.500 2.500 0 0 1 11 3z",
  book: "M6 5.500 21 3v23L6 28.500zM22.500 4 26 5.500v20l-3.500.8z",
  mug: "M5 7h17v3h2.500a4 4 0 0 1 4 4v4a5 5 0 0 1-5 5H22v1a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zm17 6v7h1.500a2 2 0 0 0 2-2v-4a1 1 0 0 0-1-1z",
  camera: "M4 10h6l2-3h8l2 3h6v16H4zm12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  headset: "M5 19a11 11 0 0 1 22 0v7h-6v-9h2.800a8 8 0 0 0-15.600 0H11v9H5z",
  vase: "M12 3h8l-1 5c4 2 6 5 6 9 0 5-3 9-5 12h-8c-2-3-5-7-5-12 0-4 2-7 6-9z",
  model: "M16 3l11 6v13l-11 7-11-7V9zm0 3.200L8.500 10.200 16 14l7.500-3.800zM7.500 12.500v8.200l7 4.400v-9zm17 0-7 3.600v9l7-4.400z",
};

export function KindIcon({ kind, size = 28 }: { kind: Kind; size?: number }) {
  return (
    <svg className="kind-icon" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" fillRule="evenodd">
      <path d={shapes[kind]} />
    </svg>
  );
}
