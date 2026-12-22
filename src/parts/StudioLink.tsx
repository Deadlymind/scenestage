"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { handOver, type Task } from "@/handover";
import type { StageSet } from "@/stage/set";

/** Goes to the studio and puts a set on its table. */
export function useStudio(): (set: StageSet, task?: Task) => Promise<void> {
  const router = useRouter();
  return async (set, task) => {
    await handOver(set, task);
    router.push("/editor/");
  };
}

/** A link into the studio. With a set, it takes that along; without one, the studio opens where the visitor left it. */
export function StudioLink({ set, task, className, children }: { set?: () => StageSet; task?: Task; className?: string; children: ReactNode }) {
  const router = useRouter();
  const open = useStudio();
  return (
    <a
      href="/editor/"
      className={className}
      onClick={(event) => {
        // In another tab the browser goes there itself.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) {
          if (set) void handOver(set(), task);
          return;
        }
        event.preventDefault();
        if (set) void open(set(), task);
        else router.push("/editor/");
      }}
    >
      {children}
    </a>
  );
}
