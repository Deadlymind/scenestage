"use client";
// The printed sheet of a product, unrolled: words in type or a picture that
// can be moved, sized and turned.
import { ImagePlus } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { arrow, drag } from "@/parts/drag";
import { Range } from "@/parts/range";
import { files, pictureTypes } from "@/stage/files";
import { drawLabel, pageFonts } from "@/stage/label";
import { layoutNames } from "@/stage/names";
import { clamp, type Label, type Layout, layouts, type Product, ranges } from "@/stage/set";
import { sheetOf } from "@/stage/sheet";
import { Choice, Colour, Group } from "./fields";

const icons: Record<Layout, ReactNode> = {
  stack: <path d="M5 5h14M5 10h9M5 15h12M5 20h4" />,
  tower: <path d="M5 20V5M10 20V9M15 20V5M20 20v-5" />,
  disc: <circle cx="12" cy="12" r="8" />,
};
const icon = (layout: Layout) => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden="true">
    {icons[layout]}
  </svg>
);

type Props = { product: Product; onLabel: (next: Partial<Label>, what?: string) => void; onPicture: (file: File) => void };

export function LabelEditor({ product, onLabel, onPicture }: Props) {
  const { label } = product;
  const field = useRef<HTMLInputElement>(null);
  const range = ranges.label;
  const pick = () => field.current?.click();
  return (
    <Group title="Label">
      <Choice
        label="What is on it"
        options={[
          { id: "words", name: "Words" },
          { id: "picture", name: "Picture" },
          { id: "none", name: "None" },
        ]}
        value={label.art}
        onChange={(art) => (art === "picture" && !label.picture ? pick() : onLabel({ art }))}
      />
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
      {label.art === "none" ? null : <LabelSheet product={product} onLabel={onLabel} />}
      {label.art === "words" ? (
        <>
          <label className="text-field">
            <span>Name</span>
            <input type="text" maxLength={80} value={label.title} data-user-content="" onChange={(event) => onLabel({ title: event.target.value }, "title")} />
          </label>
          <label className="text-field">
            <span>Small print</span>
            <input type="text" maxLength={200} value={label.line} data-user-content="" onChange={(event) => onLabel({ line: event.target.value }, "line")} />
          </label>
          <Choice label="Arrangement" className="choice-icons" options={layouts.map((layout) => ({ id: layout, name: layoutNames[layout], icon: icon(layout) }))} value={label.layout} onChange={(layout) => onLabel({ layout })} />
          <Colour name="Ink" value={label.ink} onChange={(ink) => onLabel({ ink }, "ink")} />
        </>
      ) : null}
      {label.art === "picture" ? (
        <>
          <button type="button" className="btn" onClick={pick}>
            <ImagePlus size={18} aria-hidden="true" />
            Choose another picture
          </button>
          <Range name="Size" unit="%" min={range.size[0]} max={range.size[1]} value={label.size} onChange={(size) => onLabel({ size }, "size")} />
          <Range name="Turn" unit="°" min={range.turn[0]} max={range.turn[1]} value={label.turn} onChange={(turn) => onLabel({ turn }, "turn")} />
          <Range name="Sideways" unit="%" min={range.x[0]} max={range.x[1]} value={label.x} onChange={(x) => onLabel({ x }, "x")} />
          <Range name="Down" unit="%" min={range.y[0]} max={range.y[1]} value={label.y} onChange={(y) => onLabel({ y }, "y")} />
        </>
      ) : null}
      {label.art !== "none" && sheetOf(product.kind, product.dims)?.own ? <Colour name="Label paper" value={label.paper} onChange={(paper) => onLabel({ paper }, "paper")} /> : null}
    </Group>
  );
}

/** The sheet itself. Marks show which part of it faces the front. */
function LabelSheet({ product, onLabel }: Pick<Props, "product" | "onLabel">) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { label, kind, dims, body } = product;
  const [opened, setOpened] = useState(0);
  // The picture may still be on its way from the storage of this device.
  useEffect(() => files.onReady(() => setOpened((count) => count + 1)), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `opened` says that a picture has arrived
  useEffect(() => {
    let active = true;
    void pageFonts().then((fonts) => {
      const sheet = sheetOf(kind, dims);
      if (active && canvas.current && sheet) drawLabel(canvas.current, { label, body }, sheet, fonts, files.picture(label.picture), 900);
    });
    return () => {
      active = false;
    };
  }, [label, body, kind, dims, opened]);

  const sheet = sheetOf(kind, dims);
  if (!sheet) return null;
  const [x, , width, height] = sheet.front;
  const movable = label.art === "picture";
  const { x: across, y: down } = ranges.label;
  return (
    <div
      className="label-sheet"
      dir="ltr"
      data-movable={movable || undefined}
      style={{ aspectRatio: sheet.width / sheet.height, maxWidth: `${(sheet.width / sheet.height) * 13}rem` }}
      {...(movable ? { role: "application", tabIndex: 0, "aria-label": t("Unrolled label. Move the picture with the arrow keys.") } : { role: "img", "aria-label": t("Unrolled label") })}
      onPointerDown={
        movable
          ? (event) => {
              const size = event.currentTarget.clientWidth / sheet.width;
              drag(event, { onMove: (dx, dy) => onLabel({ x: clamp(label.x + (dx / size / width) * 100, ...across), y: clamp(label.y + (dy / size / height) * 100, ...down) }, "place") });
            }
          : undefined
      }
      onKeyDown={
        movable
          ? (event) => {
              const step = arrow(event, 1, 10);
              if (!step) return;
              event.preventDefault();
              onLabel({ x: clamp(label.x + step.x, ...across), y: clamp(label.y - step.y, ...down) }, "place");
            }
          : undefined
      }
    >
      <canvas ref={canvas} />
      {sheet.width > width * 1.02 ? <i style={{ left: `${(x / sheet.width) * 100}%`, width: `${(width / sheet.width) * 100}%` }} /> : null}
    </div>
  );
}
