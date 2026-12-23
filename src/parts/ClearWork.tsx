"use client";
import { Trash2 } from "lucide-react";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { clearWork } from "@/work";

/** The second half of a double click on the first button is no answer to the question that has just come up. */
const answer = (then: () => void) => (event: MouseEvent) => {
  if (event.detail < 2) then();
};

/** Forgets everything the studio has kept on this device, after asking once. */
export function ClearWork() {
  const [state, setState] = useState<"kept" | "asking" | "clearing" | "gone" | "refused">("kept");
  const begin = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  // The pressed button gives way to two others, and comes back later. The keyboard goes along.
  useEffect(() => {
    if (state === "asking") keep.current?.focus();
    else if (state === "kept" && asked.current) begin.current?.focus();
    asked.current = state === "asking";
  }, [state]);
  const clear = () => {
    setState("clearing");
    clearWork().then(
      () => setState("gone"),
      () => setState("refused"),
    );
  };
  if (state === "asking")
    return (
      <div className="clear-ask">
        <p id="clear-question">This deletes your last set, its files and the look of the site from this browser. It cannot be undone.</p>
        <div className="clear-work">
          <button type="button" className="btn btn-main" onClick={answer(clear)}>
            <Trash2 size={18} aria-hidden="true" />
            Delete them
          </button>
          <button ref={keep} type="button" className="btn" aria-describedby="clear-question" onClick={answer(() => setState("kept"))}>
            Keep them
          </button>
        </div>
      </div>
    );
  return (
    <div className="clear-work">
      <button ref={begin} type="button" className="btn" disabled={state === "clearing" || state === "gone"} onClick={() => setState("asking")}>
        <Trash2 size={18} aria-hidden="true" />
        Clear saved work
      </button>
      <p role="status">
        {state === "gone" ? "Your last set, its files and the look of the site are gone from this browser." : state === "refused" ? "This browser did not allow it. Clear the data of this site in the browser settings instead." : ""}
      </p>
    </div>
  );
}
