"use client";
// Whatever is behind and below the products.
import { ImagePlus } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { LookPicker } from "@/parts/LookPicker";
import { Range } from "@/parts/range";
import { pictureTypes } from "@/stage/files";
import { looks } from "@/stage/looks";
import { backdropNames, floorNames } from "@/stage/names";
import { type Backdrop, type Floor, floors, type LookId, lookIds, ranges, type StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { Choice, Colour, Group, Switch } from "./fields";

const kinds = ["paper", "fade", "picture", "none"] as const satisfies readonly Backdrop["kind"][];
const icons: Record<Backdrop["kind"], ReactNode> = {
  paper: <path d="M5 4h14v9c0 4 2 5 2 7H3c0-2 2-3 2-7z" fill="currentColor" />,
  fade: (
    <>
      <path d="M4 4h16v8H4z" fill="currentColor" />
      <path d="M5 13h14v6H5z" fill="none" stroke="currentColor" strokeWidth={2} />
    </>
  ),
  picture: <path d="M4 5h16v14H4zm2.500 11.500h11L14 10l-3 4-2-2zM8 7.200a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200z" fill="currentColor" fillRule="evenodd" />,
  none: <path d="M4 4h5.300v5.300H4zM14.700 4H20v5.300h-5.300zM9.300 9.300h5.400v5.400H9.300zM4 14.700h5.300V20H4zM14.700 14.700H20V20h-5.300z" fill="currentColor" />,
};
const papers = lookIds.map((id) => [looks[id].recipe.bright.paper, looks[id].name] as const);
/** Two colours that go together, one pair for each look. */
const fades = lookIds.map((id) => ({ id, name: looks[id].name, top: looks[id].page.bright.paper, bottom: looks[id].recipe.bright.paper }));

type Props = {
  set: StageSet;
  onLook: (id: LookId) => void;
  onDark: (dark: boolean) => void;
  onChange: (next: Partial<Backdrop>, label?: string) => void;
  onFloor: (next: Partial<Floor>) => void;
  onPicture: (file: File) => void;
};

export function PaperPanel({ set, onLook, onDark, onChange, onFloor, onPicture }: Props) {
  useLocale();
  const field = useRef<HTMLInputElement>(null);
  const { backdrop, floor } = set;
  const range = ranges.backdrop;
  const pick = () => field.current?.click();
  return (
    <>
      <Group title="Light and paper">
        <LookPicker name="panel-look" value={set.look} onChange={onLook} className="gels-panel" />
        <Switch name="Dark room" checked={set.room === "dark"} onChange={onDark} />
      </Group>
      <Group title="Backdrop">
        <Choice label="What is behind the products" className="choice-icons" options={kinds.map((kind) => ({ id: kind, name: backdropNames[kind], icon: <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true">{icons[kind]}</svg> }))} value={backdrop.kind} onChange={(kind) => (kind === "picture" && !backdrop.picture ? pick() : onChange({ kind }))} />
        <input
          ref={field}
          type="file"
          hidden
          accept={pictureTypes}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onPicture(file);
          }}
        />
        {backdrop.kind === "paper" ? (
          <>
            <Colour name="Paper" value={backdrop.paper} swatches={papers} onChange={(paper) => onChange({ paper }, "paper")} />
            <Range name="Light on the paper" unit="%" min={range.light[0]} max={range.light[1]} value={backdrop.light} onChange={(light) => onChange({ light }, "light")} />
          </>
        ) : null}
        {backdrop.kind === "fade" ? (
          <>
            <span className="swatches swatches-fade">
              {fades.map(({ id, name, top, bottom }) => (
                <button key={id} type="button" aria-label={name} title={name} style={{ background: `linear-gradient(${top}, ${bottom})` }} aria-pressed={backdrop.top === top && backdrop.bottom === bottom} onClick={() => onChange({ top, bottom })} />
              ))}
            </span>
            <Colour name="Backdrop top" value={backdrop.top} onChange={(top) => onChange({ top }, "top")} />
            <Colour name="Backdrop bottom" value={backdrop.bottom} onChange={(bottom) => onChange({ bottom }, "bottom")} />
            <Range name="Backdrop angle" unit="°" min={range.angle[0]} max={range.angle[1]} value={backdrop.angle} onChange={(angle) => onChange({ angle }, "angle")} />
          </>
        ) : null}
        {backdrop.kind === "picture" ? (
          <>
            <button type="button" className="btn" onClick={pick}>
              <ImagePlus size={18} aria-hidden="true" />
              Choose another picture
            </button>
            <Range name="Size" unit="%" min={range.size[0]} max={range.size[1]} value={backdrop.size} onChange={(size) => onChange({ size }, "size")} />
            <Range name="Sideways" unit="%" min={range.x[0]} max={range.x[1]} value={backdrop.x} onChange={(x) => onChange({ x }, "x")} />
            <Range name="Down" unit="%" min={range.y[0]} max={range.y[1]} value={backdrop.y} onChange={(y) => onChange({ y }, "y")} />
          </>
        ) : null}
        {backdrop.kind === "none" ? <p className="fine">The products and their shadows are saved on nothing, ready to be laid over another picture. Choose PNG or WebP for that.</p> : null}
      </Group>
      <Group title="Floor">
        <Choice label="Surface" options={floors.map((kind) => ({ id: kind, name: floorNames[kind] }))} value={floor.kind} onChange={(kind) => onFloor({ kind })} />
        <Switch name="Shadows" checked={floor.shadows} onChange={(shadows) => onFloor({ shadows })} />
      </Group>
    </>
  );
}
