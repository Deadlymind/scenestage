"use client";
import { type ReactNode, useRef } from "react";

/** Asks for one file. `field` has to be somewhere on the page. */
export function usePicker(accept: string, onFile: (file: File) => void): { field: ReactNode; pick: () => void } {
  const input = useRef<HTMLInputElement>(null);
  return {
    pick: () => input.current?.click(),
    field: (
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // The same file can then be chosen twice in a row.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    ),
  };
}
