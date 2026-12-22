"use client";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { clearWork } from "@/work";

/** Forgets everything the studio has kept on this device. */
export function ClearWork() {
  const [state, setState] = useState<"kept" | "clearing" | "gone" | "refused">("kept");
  return (
    <div className="clear-work">
      <button
        type="button"
        className="btn"
        disabled={state === "clearing" || state === "gone"}
        onClick={() => {
          setState("clearing");
          clearWork().then(
            () => setState("gone"),
            () => setState("refused"),
          );
        }}
      >
        <Trash2 size={18} aria-hidden="true" />
        Clear saved work
      </button>
      <p role="status">
        {state === "gone" ? "Your last set, its files and the look of the site are gone from this browser." : state === "refused" ? "This browser did not allow it. Clear the data of this site in the browser settings instead." : ""}
      </p>
    </div>
  );
}
