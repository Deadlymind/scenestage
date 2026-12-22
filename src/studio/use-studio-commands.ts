"use client";
// Everything the studio can do, for the command palette and the keyboard.
import type { Dispatch, SetStateAction } from "react";
import { type Command, useCommands } from "@/kit";
import { views } from "@/stage/framing";
import { looks } from "@/stage/looks";
import { kindNames } from "@/stage/names";
import { type Camera, type Kind, limits, type LookId, lookIds, type RoomLight, samples, shapes, type StageSet } from "@/stage/set";
import type { Dialogs } from "./state";
import { type Tab, tabNames, tabs } from "./state";

type Doing = {
  set: StageSet;
  tab: Tab;
  /** False while the set is still being fetched, or a dialog has the word. */
  open: boolean;
  picked: string | null;
  chosen: string | null;
  spinning: boolean;
  busy: boolean;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  take: () => void;
  /** Missing while the picture cannot be stopped. */
  cancel: (() => void) | undefined;
  copyPicture: () => void;
  ask: () => void;
  add: (kind: Kind) => void;
  remove: (id: string) => void;
  removeLight: (id: string) => void;
  duplicate: (id: string) => void;
  addLight: () => void;
  deselect: () => void;
  relight: (look: LookId, room: RoomLight) => void;
  onCamera: (next: Partial<Camera>, label?: string) => void;
  fit: () => void;
  toggleSpin: () => void;
  keep: () => void;
  setDialog: Dispatch<SetStateAction<Dialogs>>;
  setTab: (tab: Tab) => void;
};

export function useStudioCommands(on: Doing): void {
  const { set, tab, open, picked, chosen, busy } = on;
  const room = set.products.length < limits.products;
  const gone = tab === "light" ? chosen : tab === "products" ? picked : null;
  const all: Command[] = [
    { id: "take", title: "Take the picture", group: "Picture", keys: "mod+s", also: "export download save image photo", run: on.take, when: !busy },
    { id: "cancel-picture", title: "Cancel", group: "Picture", keys: "escape", onlyKeys: true, run: () => on.cancel?.(), when: busy && on.cancel !== undefined },
    { id: "copy-picture", title: "Copy the picture", group: "Picture", keys: "mod+shift+c", also: "clipboard", run: on.copyPicture, when: !busy },
    { id: "film", title: "Film the turn", group: "Picture", also: "video webm turntable", run: () => on.setDialog("film") },
    { id: "page", title: "360° page", group: "Picture", also: "html viewer", run: () => on.setDialog("page") },
    { id: "list", title: "Shot list", group: "Picture", also: "zip batch export angles sizes", run: () => on.setDialog("list") },

    { id: "undo", title: "Undo", group: "Edit", keys: "mod+z", run: on.undo, when: on.canUndo },
    { id: "redo", title: "Redo", group: "Edit", keys: ["mod+shift+z", "mod+y"], run: on.redo, when: on.canRedo },
    { id: "duplicate", title: "Copy", group: "Edit", keys: "mod+d", also: "duplicate product", run: () => picked && on.duplicate(picked), when: picked !== null && room },
    { id: "remove", title: "Remove", group: "Edit", keys: ["delete", "backspace"], also: "delete product lamp", run: () => gone && (tab === "light" ? on.removeLight(gone) : on.remove(gone)), when: gone !== null },
    { id: "deselect", title: "Choose nothing", group: "Edit", keys: "escape", onlyKeys: true, run: on.deselect, when: !busy && picked !== null },

    { id: "open-file", title: "Open a 3D model or a picture", group: "Table", keys: "mod+o", also: "glb gltf import label", run: on.ask },
    ...[...shapes, ...samples].map((kind) => ({ id: `add-${kind}`, title: kindNames[kind], group: "Table", also: `add ${kind} product`, run: () => on.add(kind), when: room })),

    { id: "add-lamp", title: "Add a lamp", group: "Light", also: "light softbox", run: on.addLight, when: set.lamps.length < limits.lamps },
    { id: "room", title: set.room === "bright" ? "Switch the light of the room off" : "Switch the light of the room on", group: "Light", also: "dark bright room", run: () => on.relight(set.look, set.room === "bright" ? "dark" : "bright") },
    ...lookIds.map((look) => ({ id: `look-${look}`, title: looks[look].name, group: "Light", also: `gel paper colour ${look}`, run: () => on.relight(look, set.room) })),

    { id: "keep", title: "Keep this angle", group: "Camera", keys: "k", also: "bookmark camera", run: on.keep, when: set.angles.length < limits.angles },
    { id: "spin", title: on.spinning ? "Pause" : "Spin", group: "Camera", keys: "space", also: "play turntable rotate", run: on.toggleSpin },
    { id: "fit", title: "Fit", group: "Camera", keys: "0", also: "zoom reset centre", run: on.fit },
    ...Object.entries(views).map(([name, view]) => ({ id: `view-${name}`, title: name, group: "Camera", also: "view angle", run: () => on.onCamera(view) })),

    ...tabs.map((each, index) => ({ id: `tab-${each}`, title: tabNames[each], group: "Settings", keys: String(index + 1), onlyKeys: true, run: () => on.setTab(each) })),
  ];
  useCommands(open ? all : []);
}
