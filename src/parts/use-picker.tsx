"use client";
import { type ReactNode, useRef } from "react";

/** Asks for a file, or for several at once. `field` has to be somewhere on the page. */
export function usePicker(accept: string, onFiles: (files: File[]) => void, multiple = false): { field: ReactNode; pick: () => void } {
  const input = useRef<HTMLInputElement>(null);
  return {
    pick: () => input.current?.click(),
    field: (
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // The same file can then be chosen twice in a row.
          event.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    ),
  };
}
