"use client";
// The workspace: the set in the middle, its plan and settings beside it, the
// shutter always at the same place below.
import { Maximize, Pause, Play, Redo2, SlidersHorizontal, Undo2 } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { copy, fileName, save, toast } from "@/kit";
import { LookPicker } from "@/parts/LookPicker";
import { placeBy } from "@/parts/place";
import { Shutter } from "@/parts/Shutter";
import type { Mood } from "@/parts/StageView";
import { useJob } from "@/parts/use-job";
import { useWide } from "@/parts/use-media";
import { light, looks } from "@/stage/looks";
import { lampNames } from "@/stage/names";
import { endings, pictureNames } from "@/stage/orders";
import { type Angle, type Camera, type Kind, type Lamp, type LookId, type Product, product, type RoomLight, seenFrom, type StageSet } from "@/stage/set";
import type { Studio as Engine } from "@/stage/studio";
import { useLocale } from "@/use-locale";
import { Angles } from "./Angles";
import { CameraPanel } from "./CameraPanel";
import { addLamp, addProduct, changeBackdrop, changeCamera, changeFloor, changeLabel, changeLamp, changeProduct, copyProduct, isAt, keepAngle, nameAngle, nextNumber, removeAngle, removeLamp, removeProduct, returnAngle, returnLamp, returnProduct } from "./changes";
import { FilmDialog } from "./FilmDialog";
import { LightPanel } from "./LightPanel";
import { ListDialog } from "./ListDialog";
import { angleNameOf, nameOf } from "./names";
import { OutputBar } from "./OutputBar";
import { useOutput } from "./output";
import { PageDialog } from "./PageDialog";
import { PaperPanel } from "./PaperPanel";
import { Plan } from "./Plan";
import { ProductPanel } from "./ProductPanel";
import type { Dialogs, Tab } from "./state";
import { Tabs } from "./Tabs";
import { titleOf } from "./title";
import { useFiles } from "./use-files";
import { useSet } from "./use-set";
import { useSpin } from "./use-spin";
import { useStudioCommands } from "./use-studio-commands";
import { Viewfinder } from "./Viewfinder";
import "./studio.css";

const roomy = { x: 96, y: 26 };
const narrow = { x: 12, y: 12 };

export function Studio() {
  useLocale();
  const wide = useWide();
  const { history, open, fresh, pictured, missing, keeping, task } = useSet();
  const { value: set, set: change, undo, redo, canUndo, canRedo } = history;
  const output = useOutput();
  const [tab, setTab] = useState<Tab>("products");
  const [picked, setPicked] = useState<string | null>("bottle");
  const [chosen, setChosen] = useState<string | null>("lamp-1");
  const [held, setHeld] = useState(false);
  const [dialog, setDialog] = useState<Dialogs>(null);
  /** The longest side a picture can have on this device, as soon as that is known. */
  const [largest, setLargest] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const [{ mood, trouble }, setState] = useState<{ mood: Mood; trouble: string }>({ mood: "warming", trouble: "" });
  const onMood = useCallback((mood: Mood, trouble: string) => setState({ mood, trouble }), []);
  /** Why there is no live picture yet, or never will be. Nobody should take the picture of the sample for their own set. */
  const why = mood !== "warming" ? trouble : pictured === "like" ? "This is still the picture of the sample. Your changes appear as soon as the lamps are warm." : "The lamps are warming up.";
  const shot = useJob();
  const [copying, setCopying] = useState(false);
  const [flash, setFlash] = useState(0);
  const met = useCallback((engine: Engine) => setLargest(engine.largest), []);

  useEffect(() => {
    if (task) setDialog(task);
  }, [task]);
  // Every tab begins at its top, however far down the last one was read.
  const sheet = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another tab is the reason to go back up
  useLayoutEffect(() => {
    if (sheet.current) sheet.current.scrollTop = 0;
  }, [tab]);
  const pickedId = set.products.some(({ id }) => id === picked) ? picked : null;
  const chosenId = set.lamps.some(({ id }) => id === chosen) ? chosen : null;

  const { shown, spinning, toggle: toggleSpin, rest, drop } = useSpin(set, change);

  const onCamera = useCallback(
    (next: Partial<Camera>, label?: string) => {
      setTouched(true);
      change((before) => changeCamera(before, next), label);
    },
    [change],
  );
  const onLamp = (id: string, next: Partial<Lamp>, label?: string) => change((before) => changeLamp(before, id, next), label);
  const onProduct = (id: string, next: Partial<Product>, label?: string) => change((before) => changeProduct(before, id, next), label);
  const relight = (look: LookId, room: RoomLight) => change((before) => light(before, look, room));

  const pick = (id: string | null) => {
    setPicked(id);
    if (id) setTab("products");
  };
  const add = (kind: Kind) => {
    const added = product(kind);
    change((before) => addProduct(before, added));
    pick(added.id);
  };
  /** Says what is gone, and offers to bring exactly that back. */
  const removed = (name: string, comeBack: (before: StageSet) => StageSet) => toast(t("Removed: {name}", { name }), { id: "removed", action: { label: t("Undo"), onClick: () => change(comeBack) } });
  const remove = (id: string) => {
    const at = set.products.findIndex((one) => one.id === id);
    const gone = set.products[at];
    if (!gone) return;
    change((before) => removeProduct(before, id));
    setPicked(set.products.find((one) => one.id !== id)?.id ?? null);
    removed(nameOf(gone), (before) => returnProduct(before, gone, at));
  };
  const removeLight = (id: string) => {
    const at = set.lamps.findIndex((one) => one.id === id);
    const gone = set.lamps[at];
    if (!gone) return;
    change((before) => removeLamp(before, id));
    setChosen(set.lamps.find((one) => one.id !== id)?.id ?? null);
    removed(t(lampNames[gone.shape]), (before) => returnLamp(before, gone, at));
  };
  const forget = (angle: Angle) => {
    const at = set.angles.indexOf(angle);
    change((before) => removeAngle(before, angle.id));
    removed(angleNameOf(angle, at), (before) => returnAngle(before, angle, at));
  };
  const duplicate = (id: string) => {
    const copied = copyProduct(set, id);
    if (!copied) return;
    change(copied.set);
    pick(copied.id);
  };
  const addLight = () => {
    const added = addLamp(set);
    if (!added) return;
    change(added.set);
    setChosen(added.id);
    setTab("light");
  };

  const { fields, ask, askModel, labelWith, backdropWith } = useFiles({ set, change, open, fresh, picked: pickedId, onPaper: tab === "paper", pick, showPaper: () => setTab("paper") });
  const outputButton = useRef<HTMLButtonElement>(null);
  const outputSheet = useRef<HTMLDivElement>(null);

  /** Takes the picture as it is seen now. */
  const develop = async (scene: StageSet, kind: typeof output.kind, watch: { signal?: AbortSignal; onProgress?: (share: number) => void } = {}) => {
    const [{ photo }, { studio }] = await Promise.all([import("@/stage/take"), import("@/stage/studio")]);
    const made = await photo(await studio(), scene, kind, output.long, watch);
    return { ...made, name: fileName(`${titleOf(scene)} ${made.width}x${made.height}`, endings[made.kind]) };
  };
  const take = () => {
    const scene = rest();
    setFlash((count) => count + 1);
    void shot.run(async (watch) => {
      const { blob, name, kind } = await develop(scene, output.kind, watch);
      save(blob, name);
      if (kind !== output.kind) toast(t("Your browser saved a PNG because the selected format is unavailable."), { id: "kind" });
    }, "The picture could not be taken.");
  };
  const copyPicture = () => {
    const scene = rest();
    setCopying(true);
    // The shutter shows how far the picture is. The browser already waits for it, so it cannot be called off.
    void shot
      .run(async ({ onProgress }) => {
        await copy(develop(scene, "png", { onProgress }).then(({ blob }) => blob), t("Copied the picture"));
      }, "The picture could not be taken.")
      .finally(() => setCopying(false));
  };
  const cancel = copying ? undefined : shot.cancel;
  const sendable = async () => {
    const { blob, name } = await develop(rest(), "png");
    return [new File([blob], name, { type: blob.type })];
  };

  const keep = () => {
    const scene = rest();
    const kept = scene.angles.findIndex((angle) => isAt(scene.camera, angle));
    if (kept < 0) change(keepAngle(scene, t("Angle {number}", { number: nextNumber(scene.angles) })));
    else toast(t("This angle is kept already: {name}", { name: angleNameOf(scene.angles[kept], kept) }), { id: "kept" });
  };
  const go = (angle: Angle) => {
    drop();
    change((before) => seenFrom(before, angle.camera));
  };
  const fit = () => onCamera({ zoom: 100, x: 0, y: 0 });

  useStudioCommands({ set, tab, open: open && !dialog, picked: pickedId, chosen: chosenId, spinning, busy: shot.share !== null, canUndo, canRedo, undo, redo, take, cancel, copyPicture, ask, add, remove, removeLight, duplicate, addLight, deselect: () => setPicked(null), relight, onCamera, fit, toggleSpin, keep, setDialog, setTab });

  const strip = <Angles set={set} ready={open} onGo={go} onKeep={keep} onRemove={forget} />;
  const { paper, ink, gel, on } = looks[set.look].page[set.room];
  /** Until the set is on the table, its place has the colours of the page. */
  const coloured = open ? { "data-look": set.look, style: { "--paper": paper, "--ink": ink, "--gel": gel, "--on": on } as CSSProperties } : {};
  const plan = (
    <Plan
      set={shown}
      tab={tab}
      lamp={chosenId}
      product={pickedId}
      onTab={setTab}
      onLamp={(id) => {
        setChosen(id);
        setTab("light");
      }}
      onProduct={pick}
      changeLamp={onLamp}
      changeProduct={onProduct}
      onHold={setHeld}
    />
  );
  /** Escape first closes an open menu, and nothing else. */
  const guard = (event: KeyboardEvent) => {
    if (event.key === "Escape" && document.querySelector(":popover-open")) event.stopPropagation();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only holds a key back from the shortcuts
    <div className="studio" data-open={open || undefined} onKeyDown={guard}>
      <h1 className="hidden">Studio</h1>
      {fields[0]}
      {fields[1]}
      {fields[2]}
      <section className="studio-set" aria-label={t("Set")} {...coloured}>
        <Viewfinder set={shown} ready={open} heads={held} picked={tab === "products" ? pickedId : null} onPick={pick} onCamera={onCamera} onStart={rest} onStudio={met} onMood={onMood} why={why} margin={wide ? roomy : narrow} poster={pictured} touched={!fresh || touched || spinning} />
        {wide ? (
          <div className="studio-gels">
            <LookPicker name="set-look" value={set.look} onChange={(look) => relight(look, set.room)} className="hanging" />
            <button type="button" className="cord" role="switch" aria-checked={set.room === "bright"} aria-label={t("Light of the room")} title={set.room === "bright" ? t("Switch the light of the room off") : t("Switch the light of the room on")} onClick={() => relight(set.look, set.room === "bright" ? "dark" : "bright")}>
              <i aria-hidden="true" />
            </button>
          </div>
        ) : null}
        <div className="studio-moves">
          <button type="button" className="icon-button" aria-pressed={spinning} aria-label={spinning ? t("Pause") : t("Spin")} title={spinning ? t("Pause") : t("Spin")} onClick={toggleSpin}>
            {spinning ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
          </button>
          <button type="button" className="icon-button" aria-label={t("Fit")} title={t("Fit")} onClick={fit}>
            <Maximize size={20} aria-hidden="true" />
          </button>
        </div>
        {flash ? <div key={flash} className="flash" aria-hidden="true" /> : null}
      </section>

      <div className="studio-desk">
        <div className="desk-left">
          <button type="button" className="icon-button" aria-label={t("Undo")} title={t("Undo")} disabled={!canUndo} onClick={undo}>
            <Undo2 size={20} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" aria-label={t("Redo")} title={t("Redo")} disabled={!canRedo} onClick={redo}>
            <Redo2 size={20} aria-hidden="true" />
          </button>
          {wide ? strip : null}
        </div>
        <Shutter share={shot.share} waiting={why ? t(why) : undefined} onPress={take} onCancel={cancel} />
        <div className="desk-right">
          <button ref={outputButton} type="button" className="icon-button desk-open" popoverTarget="output" aria-label={`${t("File type and size")}: ${pictureNames[output.kind]}, ${output.long} px`}>
            <SlidersHorizontal size={20} aria-hidden="true" />
            <span data-user-content="">
              {pictureNames[output.kind]} {output.long}
            </span>
          </button>
          <div ref={outputSheet} id="output" popover="auto" className="output" onToggle={(event) => (event.newState === "open" ? placeBy(outputButton.current, outputSheet.current) : undefined)}>
            <OutputBar set={set} largest={largest} busy={shot.share !== null} onFilm={() => setDialog("film")} onPage={() => setDialog("page")} onList={() => setDialog("list")} onCopy={copyPicture} make={sendable} />
          </div>
        </div>
      </div>

      <aside className="studio-panel" aria-label={t("Settings")}>
        {wide ? plan : null}
        <Tabs tab={tab} label={t("Settings")} onTab={setTab} />
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a panel that scrolls has to be reachable with the keyboard */}
        <div ref={sheet} id="panel" className="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
          {tab === "products" ? (
            <ProductPanel
              set={set}
              picked={pickedId}
              missing={missing}
              onPick={pick}
              onAdd={add}
              onOpen={askModel}
              onCopy={duplicate}
              onRemove={remove}
              onChange={onProduct}
              onLabel={(id, next, label) => change((before) => changeLabel(before, id, next), label)}
              onPicture={labelWith}
            />
          ) : null}
          {tab === "light" && !wide ? (
            <>
              <LookPicker name="set-look" value={set.look} onChange={(look) => relight(look, set.room)} />
              {plan}
            </>
          ) : null}
          {tab === "light" ? <LightPanel set={set} chosen={chosenId} onChoose={setChosen} onAdd={addLight} onRemove={removeLight} onChange={onLamp} onRoom={(next, label) => change((before) => ({ ...before, ...next }), label)} /> : null}
          {tab === "paper" ? (
            <PaperPanel
              set={set}
              onLook={(look) => relight(look, set.room)}
              onDark={(dark) => relight(set.look, dark ? "dark" : "bright")}
              onChange={(next, label) => change((before) => changeBackdrop(before, next), label && `backdrop-${label}`)}
              onFloor={(next) => change((before) => changeFloor(before, next))}
              onPicture={backdropWith}
            />
          ) : null}
          {tab === "camera" ? (
            <>
              {wide ? null : strip}
              <CameraPanel set={set} onChange={(next, label) => onCamera(next, label && `camera-${label}`)} />
            </>
          ) : null}
        </div>
        <p className="saved" data-refused={keeping === "refused" || undefined}>
          {/* Only the bad news is read out. The rest changes all the time. */}
          <span role="status">{keeping === "refused" ? "This browser keeps no drafts. Save your pictures before you leave." : ""}</span>
          {keeping === "waiting" ? "Keeping your changes" : keeping === "kept" ? "Kept in this browser" : fresh ? "This is a sample. Your changes are kept in this browser." : ""}
        </p>
      </aside>

      {dialog === "film" ? <FilmDialog set={set} onClose={() => setDialog(null)} onPage={() => setDialog("page")} /> : null}
      {dialog === "page" ? <PageDialog set={set} onClose={() => setDialog(null)} /> : null}
      {dialog === "list" ? <ListDialog set={set} onClose={() => setDialog(null)} onName={(id, name) => change((before) => nameAngle(before, id, name), `angle-${id}`)} /> : null}
    </div>
  );
}
