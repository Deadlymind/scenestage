"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { complain } from "./complain";

export type Work = (watch: { signal: AbortSignal; onProgress: (share: number) => void }) => Promise<void>;
export type Job = {
  /** How much is done, or null while nothing is being made. */
  share: number | null;
  run: (work: Work, complaint: string) => Promise<boolean>;
  cancel: () => void;
};

/** One long piece of work at a time, with progress and a way out. */
export function useJob(): Job {
  const [share, setShare] = useState<number | null>(null);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);
  const run = useCallback(async (work: Work, complaint: string) => {
    if (running.current) return false;
    const control = new AbortController();
    running.current = control;
    setShare(0);
    try {
      await work({ signal: control.signal, onProgress: setShare });
      return true;
    } catch (error) {
      if (!control.signal.aborted) complain(complaint, error);
      return false;
    } finally {
      running.current = null;
      setShare(null);
    }
  }, []);
  const cancel = useCallback(() => running.current?.abort(), []);
  return { share, run, cancel };
}
