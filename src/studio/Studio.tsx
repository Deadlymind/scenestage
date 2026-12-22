"use client";
// The workspace: the set in the middle, its plan and settings beside it, the
// shutter always at the same place below.
import { Maximize, Pause, Play, Redo2, SlidersHorizontal, Undo2 } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { copy, fileName, save, toast, useIntake } from "@/kit";
import { complain } from "@/parts/complain";
import { LookPicker } from "@/parts/LookPicker";
import { placeBy } from "@/parts/place";
import { Shutter } from "@/parts/Shutter";
import type { Mood } from "@/parts/StageView";
import { useJob } from "@/parts/use-job";
import { useWide } from "@/parts/use-media";
import { files, modelTypes, pictureTypes } from "@/stage/files";
import { firstSize } from "@/stage/label";
import { light, looks } from "@/stage/looks";
import { lampNames } from "@/stage/names";
import { endings, pictureNames } from "@/stage/orders";
import { type Angle, type Camera, full, type Kind, type Lamp, limits, type LookId, type Product, product, type RoomLight, seenFrom, type StageSet } from "@/stage/set";
import { sheetOf } from "@/stage/sheet";
import type { Studio as Engine } from "@/stage/studio";
import { useLocale } from "@/use-locale";
import { Angles } from "./Angles";
import { CameraPanel } from "./CameraPanel";
import { addLamp, addProduct, changeBackdrop, changeCamera, changeFloor, changeLabel, changeLamp, changeProduct, copyProduct, keepAngle, nameAngle, nextNumber, removeAngle, removeLamp, removeProduct, returnAngle, returnLamp, returnProduct } from "./changes";
import { FilmDialog } from "./FilmDialog";
import { LightPanel } from "./LightPanel";
import { ListDialog } from "./ListDialog";
import { nameOf } from "./names";
import { OutputBar } from "./OutputBar";
import { useOutput } from "./output";
import { PageDialog } from "./PageDialog";
import { PaperPanel } from "./PaperPanel";
import { Plan } from "./Plan";
import { ProductPanel } from "./ProductPanel";
import { type Dialogs, type Tab, tabNames, tabs } from "./state";
import { titleOf } from "./title";
import { useSet } from "./use-set";
import { useStudioCommands } from "./use-studio-commands";
import { Viewfinder } from "./Viewfinder";
import "./studio.css";

const roomy = { x: 96, y: 26 };
const narrow = { x: 12, y: 12 };

export function Studio() {
  useLocale();
  const wide = useWide();
  const { history, open, fresh, missing, savedAt, refused, task } = useSet();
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
  /** Why there is no live picture yet, or never will be. */
  const why = mood === "warming" ? "The lamps are warming up." : trouble;
  /** The sample was on the table when the studio opened. There is a finished picture of it. */
  const [sampled, setSampled] = useState(false);
  const shot = useJob();
  const [flash, setFlash] = useState(0);
  const met = useCallback((engine: Engine) => setLargest(engine.largest), []);

  useEffect(() => {
    if (task) setDialog(task);
  }, [task]);
  const pickedId = set.products.some(({ id }) => id === picked) ? picked : null;
  const chosenId = set.lamps.some(({ id }) => id === chosen) ? chosen : null;

  // Turning by itself is a movement of its own. When it stops, it becomes one step.
  const [spin, setSpin] = useState<number | null>(null);
  const spinning = spin !== null;
  useEffect(() => {
    if (!spinning) return;
    let frame = 0;
    let last = performance.now();
    const step = (time: number) => {
      const by = Math.min(60, Math.max(0, time - last)) * 0.045;
      last = time;
      setSpin((before) => (before === null ? null : full(before + by)));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [spinning]);
  const now = useRef({ set, spin, fresh });
  useEffect(() => {
    now.current = { set, spin, fresh };
  });
  useEffect(() => {
    if (open) setSampled(now.current.fresh);
  }, [open]);
  const shown = useMemo<StageSet>(() => (spin === null ? set : changeCamera(set, { turn: full(set.camera.turn + spin) })), [set, spin]);
  /** Ends the turning where it is, and gives back the set as it is seen now. */
  const rest = useCallback((): StageSet => {
    const { set: before, spin: by } = now.current;
    if (by === null) return before;
    const next = changeCamera(before, { turn: full(before.camera.turn + by) });
    change(next);
    setSpin(null);
    now.current = { ...now.current, set: next, spin: null };
    return next;
  }, [change]);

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
    removed(angle.name, (before) => returnAngle(before, angle, at));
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

  const openModel = async (file: File, instead?: string) => {
    try {
      if (!instead && !now.current.fresh && set.products.length >= limits.products) {
        toast.error(t("There is room for {count} products. Remove one first.", { count: limits.products }));
        return;
      }
      const id = await files.add(file);
      const model = files.model(id);
      if (!model) return;
      const name = file.name.replace(/\.glb$/i, "");
      if (instead) {
        onProduct(instead, { file: id, name, shape: model.shape });
        return;
      }
      const added = product("model", { file: id, name, shape: model.shape });
      // Nobody needs the sample any more once their own model is here.
      const alone = now.current.fresh;
      change((before) => addProduct(alone ? { ...before, products: [] } : before, added));
      pick(added.id);
      if (files.refused) toast.error(t("This browser keeps no files."), { description: t("Your model is there until you close the tab.") });
    } catch (error) {
      complain("This model could not be opened.", error, "Could not read this model. Check that it is an uncompressed GLB with embedded textures.");
    }
  };
  const openPicture = async (file: File, target: { label?: string; backdrop?: boolean } = {}) => {
    try {
      const id = await files.add(file);
      const picture = files.picture(id);
      if (!picture) return;
      const takes = (one: Product | undefined) => (one && sheetOf(one.kind, one.dims) ? one : undefined);
      const one = target.backdrop || (!target.label && tab === "paper") ? undefined : takes(set.products.find((each) => each.id === (target.label ?? pickedId))) ?? set.products.find((each) => takes(each));
      if (!one) {
        change((before) => changeBackdrop(before, { kind: "picture", picture: id, size: 100, x: 0, y: 0 }));
        setTab("paper");
        return;
      }
      const sheet = sheetOf(one.kind, one.dims);
      change((before) => changeLabel(before, one.id, { art: "picture", picture: id, size: sheet ? firstSize(sheet, picture) : 100, x: 0, y: 0, turn: 0 }));
      pick(one.id);
    } catch (error) {
      complain("This picture could not be opened.", error, "Save it as PNG or JPEG and try again.");
    }
  };
  // A file from another app can be here before the last set is back on the table. Then it waits.
  const [waiting, setWaiting] = useState<File | null>(null);
  const intake = useIntake({
    accept: `${modelTypes},${pictureTypes}`,
    dropText: t("Drop a 3D model to put it on the table, or a picture for the label"),
    onFiles: ([file]) => setWaiting(file),
  });
  useEffect(() => {
    if (!open || !waiting) return;
    setWaiting(null);
    void (/\.glb$/i.test(waiting.name) ? openModel(waiting) : openPicture(waiting));
  });
  const outputButton = useRef<HTMLButtonElement>(null);
  const outputSheet = useRef<HTMLDivElement>(null);
  const modelField = useRef<HTMLInputElement>(null);
  const instead = useRef<string | undefined>(undefined);
  const askModel = (id?: string) => {
    instead.current = id;
    modelField.current?.click();
  };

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
  const copyPicture = () => void copy(develop(rest(), "png").then(({ blob }) => blob), t("Copied the picture"));
  const sendable = async () => {
    const { blob, name } = await develop(rest(), "png");
    return [new File([blob], name, { type: blob.type })];
  };

  const keep = () => {
    const scene = rest();
    change(keepAngle(scene, t("Angle {number}", { number: nextNumber(scene.angles) })));
  };
  const go = (angle: Angle) => {
    setSpin(null);
    change((before) => seenFrom(before, angle.camera));
  };
  const fit = () => onCamera({ zoom: 100, x: 0, y: 0 });
  const toggleSpin = () => (spinning ? rest() : setSpin(0));

  useStudioCommands({ set, tab, open: open && !dialog, picked: pickedId, chosen: chosenId, spinning, busy: shot.share !== null, canUndo, canRedo, undo, redo, take, cancel: shot.cancel, copyPicture, ask: intake.pick, add, remove, removeLight, duplicate, addLight, deselect: () => setPicked(null), relight, onCamera, fit, toggleSpin, keep, setDialog, setTab });

  const strip = <Angles set={set} ready={open} onGo={go} onKeep={keep} onRemove={forget} />;
  const { page } = looks[set.look];
  const colours = page[set.room];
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
  /** Keys that the thing in focus, or an open menu, needs for itself. */
  const guard = (event: KeyboardEvent) => {
    const own = event.key === " " && event.target instanceof HTMLInputElement;
    const menu = event.key === "Escape" && document.querySelector(":popover-open") !== null;
    if (own || menu) event.stopPropagation();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only holds keys back from the shortcuts
    <div className="studio" data-open={open || undefined} onKeyDown={guard}>
      <h1 className="hidden">Studio</h1>
      {intake.field}
      <input
        ref={modelField}
        type="file"
        hidden
        accept={modelTypes}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void openModel(file, instead.current);
        }}
      />
      <section className="studio-set" aria-label={t("Set")} data-look={set.look} style={{ "--paper": colours.paper, "--ink": colours.ink, "--gel": colours.gel, "--on": colours.on } as CSSProperties}>
        <Viewfinder set={shown} ready={open} heads={held} picked={tab === "products" ? pickedId : null} onPick={pick} onCamera={onCamera} onStart={rest} onStudio={met} onMood={onMood} why={why} margin={wide ? roomy : narrow} poster={sampled} touched={!fresh || touched || spinning} />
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
        <Shutter share={shot.share} waiting={why ? t(why) : undefined} onPress={take} onCancel={shot.cancel} />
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
        <div className="tabs" role="tablist" aria-label={t("Settings")}>
          {tabs.map((each) => (
            <button
              key={each}
              id={`tab-${each}`}
              type="button"
              role="tab"
              aria-selected={tab === each}
              aria-controls="panel"
              tabIndex={tab === each ? 0 : -1}
              onClick={() => setTab(each)}
              onKeyDown={(event) => {
                const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (!by) return;
                event.preventDefault();
                const forward = document.documentElement.dir === "rtl" ? -by : by;
                const next = tabs[(tabs.indexOf(each) + forward + tabs.length) % tabs.length];
                setTab(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {tabNames[each]}
            </button>
          ))}
        </div>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a panel that scrolls has to be reachable with the keyboard */}
        <div id="panel" className="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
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
              onPicture={(id, file) => void openPicture(file, { label: id })}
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
              onPicture={(file) => void openPicture(file, { backdrop: true })}
            />
          ) : null}
          {tab === "camera" ? (
            <>
              {wide ? null : strip}
              <CameraPanel set={set} onChange={(next, label) => onCamera(next, label && `camera-${label}`)} />
            </>
          ) : null}
        </div>
        <p className="saved" role="status">
          {refused ? "This browser keeps no drafts. Save your pictures before you leave." : savedAt ? "Kept in this browser" : ""}
        </p>
      </aside>

      {dialog === "film" ? <FilmDialog set={set} onClose={() => setDialog(null)} onPage={() => setDialog("page")} /> : null}
      {dialog === "page" ? <PageDialog set={set} onClose={() => setDialog(null)} /> : null}
      {dialog === "list" ? <ListDialog set={set} onClose={() => setDialog(null)} onName={(id, name) => change((before) => nameAngle(before, id, name), `angle-${id}`)} /> : null}
    </div>
  );
}
