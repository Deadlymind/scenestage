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
import { draftKey, rememberOwn, setAside } from "@/work";

const idsOf = (products: StageSet["products"]) => products.map(({ id }) => id).join();
const sample = (look: LookId, room: RoomLight): StageSet => staged(trio, look, room, { turn: 0, tilt: 11, lens: 62, format: "1:1" });

export type OpenSet = {
  history: History<StageSet>;
  /** True once the draft has been read and the right set is on the table. */
  open: boolean;
  /** True while the sample has not been touched. */
  fresh: boolean;
  /** The products of the sample are on the table, or about to be. There is a finished picture of them. */
  pictured: boolean;
  missing: readonly string[];
  /** The set is on its way into the browser's storage, there already, or refused. The sample is not kept. */
  keeping: "waiting" | "kept" | "refused" | null;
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
  /** Worth coming back to, even when every step has been undone. */
  const own = !fresh || history.canRedo;

  /** Fetches the files of a set, and says so when one of them is gone. */
  const fetchFiles = useCallback(async (of: StageSet) => {
    const gone = await files.ready(of);
    setMissing(gone);
    if (gone.length) toast.error(t("A file of this set is no longer in this browser."), { description: t("Its place is still there. Choose the file again.") });
  }, []);

  const draft = useDraft<unknown>(draftKey, open && own ? value : null, (stored) => {
    const found = readSet(stored);
    if (!started.current) {
      kept.current = found;
      return;
    }
    // Later on it is the set from another tab, which the visitor has asked for.
    if (!found) return;
    setMine(true);
    set(found);
    void fetchFiles(found);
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
    await fetchFiles(first);
    const others = [old, await setAside()].filter((one) => one !== null);
    await files.tidy([first, ...others]).catch(() => undefined);
  }, [look, room, reset, set, history.undo, fetchFiles]);

  useEffect(() => {
    if (!draft.ready || started.current) return;
    started.current = true;
    void begin();
  }, [draft.ready, begin]);

  useEffect(() => {
    if (open) rememberOwn(own);
  }, [open, own]);

  // The page takes on the colours of the set, also when a step is undone.
  useEffect(() => {
    if (open) setLook(value.look);
  }, [open, value.look]);

  const pictured = sampled && idsOf(value.products) === idsOf(trio);
  const keeping = draft.refused ? "refused" : draft.pending ? "waiting" : draft.savedAt ? "kept" : null;
  return { history, open, fresh, pictured, missing, keeping, task };
}
