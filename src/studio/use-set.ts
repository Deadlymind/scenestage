"use client";
// The set that is being worked on: opened from the draft, from the home page
// or as a sample, with undo, and kept on this device.
import { useCallback, useEffect, useRef, useState } from "react";
import { type Task, takeOver } from "@/handover";
import { trio } from "@/home/sets";
import { t } from "@/i18n";
import { type History, toast, useDraft, useHistory } from "@/kit";
import { setLook, useLook, useRoom } from "@/look";
import { files } from "@/stage/files";
import { staged } from "@/stage/looks";
import { type LookId, readSet, type RoomLight, type StageSet } from "@/stage/set";
import { draftKey, rememberOwn } from "@/work";

const sample = (look: LookId, room: RoomLight): StageSet => staged(trio, look, room, { turn: 0, tilt: 11, lens: 62, format: "1:1" });

export type OpenSet = {
  history: History<StageSet>;
  /** True once the draft has been read and the right set is on the table. */
  open: boolean;
  /** True while the sample has not been touched. */
  fresh: boolean;
  /** The studio began with the sample, or is about to. There is a finished picture of it. */
  sampled: boolean;
  missing: readonly string[];
  savedAt: number | null;
  refused: boolean;
  /** What the visitor wanted to do when they came from another page. */
  task: Task | null;
};

export function useSet(): OpenSet {
  const look = useLook();
  const { room } = useRoom();
  const history = useHistory<StageSet>(() => sample("arctic", "bright"));
  const { value, reset, set } = history;
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState(false);
  const [sampled, setSampled] = useState(true);
  const [missing, setMissing] = useState<readonly string[]>([]);
  const [task, setTask] = useState<Task | null>(null);
  const kept = useRef<StageSet | null>(null);
  const started = useRef(false);
  const fresh = !mine && !history.canUndo;
  const draft = useDraft<unknown>(draftKey, open && !fresh ? value : null, (stored) => {
    kept.current = readSet(stored);
  });

  const begin = useCallback(async () => {
    const handed = await takeOver();
    const old = kept.current;
    const first = handed?.set ?? old ?? sample(look, room);
    if (handed && old) {
      // The last set is one step back, so nothing is lost.
      reset(old);
      set(first);
      toast(t("The set from the other page is on the table."), { id: "handed", description: t("Your last set is one step back."), action: { label: t("Bring it back"), onClick: history.undo } });
    } else reset(first);
    setMine(Boolean(handed ?? old));
    setSampled(!(handed ?? old));
    setTask(handed?.task ?? null);
    setOpen(true);
    const gone = await files.ready(first);
    setMissing(gone);
    if (gone.length) toast.error(t("A file of this set is no longer in this browser."), { description: t("Its place is still there. Choose the file again.") });
    await files.tidy(old ? [first, old] : [first]).catch(() => undefined);
  }, [look, room, reset, set, history.undo]);

  useEffect(() => {
    if (!draft.ready || started.current) return;
    started.current = true;
    void begin();
  }, [draft.ready, begin]);

  useEffect(() => {
    if (open) rememberOwn(!fresh);
  }, [open, fresh]);

  // The page takes on the colours of the set, also when a step is undone.
  useEffect(() => {
    if (open) setLook(value.look);
  }, [open, value.look]);

  return { history, open, fresh, sampled, missing, savedAt: draft.savedAt, refused: draft.refused, task };
}
