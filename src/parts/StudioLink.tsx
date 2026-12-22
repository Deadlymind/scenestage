"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { handOver, type Task } from "@/handover";
import type { StageSet } from "@/stage/set";

/** A link into the studio. With a set, it takes that along; without one, the studio opens where the visitor left it. */
export function StudioLink({ set, task, className, children }: { set?: () => StageSet; task?: Task; className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <a
      href="/editor/"
      className={className}
      onClick={(event) => {
        const kept = set ? handOver(set(), task) : Promise.resolve();
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
        event.preventDefault();
        void kept.then(() => router.push("/editor/"));
      }}
    >
      {children}
    </a>
  );
}
