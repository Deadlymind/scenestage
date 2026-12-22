"use client";
// Everything about the things on the table.
import { Copy, FolderOpen, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import { locale, plural, t } from "@/i18n";
import { KindIcon } from "@/parts/KindIcon";
import { placeBy } from "@/parts/place";
import { Range } from "@/parts/range";
import { files } from "@/stage/files";
import { finishNames, kindNames, partNames } from "@/stage/names";
import { dims, finishes, type Kind, limits, type Product, ranges, samples, shapes, type StageSet } from "@/stage/set";
import { sheetOf } from "@/stage/sheet";
import { useLocale } from "@/use-locale";
import { Choice, Colour, Group, Switch } from "./fields";
import { LabelEditor } from "./LabelEditor";
import { nameOf } from "./names";

type Props = {
  set: StageSet;
  picked: string | null;
  /** Files that this browser no longer has. */
  missing: readonly string[];
  onPick: (id: string) => void;
  onAdd: (kind: Kind) => void;
  /** Asks for a model: a new one, or a new file for this product. */
  onOpen: (instead?: string) => void;
  onCopy: (id: string) => void;
  onRemove: (id: string) => void;
  onChange: (id: string, next: Partial<Product>, label?: string) => void;
  onLabel: (id: string, next: Partial<Product["label"]>, label?: string) => void;
  onPicture: (id: string, file: File) => void;
};

export function ProductPanel({ set, picked, missing, onPick, onAdd, onOpen, onCopy, onRemove, onChange, onLabel, onPicture }: Props) {
  useLocale();
  const full = set.products.length >= limits.products;
  const product = set.products.find((one) => one.id === picked);
  return (
    <>
      <div className="tiles">
        {set.products.map((one) => (
          <button key={one.id} type="button" className="tile" aria-pressed={one.id === picked} onClick={() => onPick(one.id)}>
            <KindIcon kind={one.kind} />
            <span data-user-content="">{nameOf(one)}</span>
          </button>
        ))}
        <AddMenu full={full} onAdd={onAdd} onOpen={() => onOpen()} />
      </div>
      {product ? (
        <Settings key={product.id} product={product} full={full} missing={missing} onOpen={onOpen} onCopy={onCopy} onRemove={onRemove} onChange={onChange} onLabel={onLabel} onPicture={onPicture} />
      ) : (
        <p className="panel-hint">{set.products.length ? "Choose a product here, on the plan or in the picture to change it." : "The table is empty. Add a shape or open a 3D model."}</p>
      )}
    </>
  );
}

function AddMenu({ full, onAdd, onOpen }: { full: boolean; onAdd: (kind: Kind) => void; onOpen: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const choose = (work: () => void) => () => {
    menu.current?.hidePopover();
    work();
  };
  const row = (kind: Kind) => (
    <button key={kind} type="button" onClick={choose(() => onAdd(kind))}>
      <KindIcon kind={kind} />
      {kindNames[kind]}
    </button>
  );
  return (
    <>
      <button ref={button} type="button" className="tile tile-add" popoverTarget="add-product" disabled={full} title={full ? t("There is room for {count} products. Remove one first.", { count: limits.products }) : undefined}>
        <Plus size={24} aria-hidden="true" />
        <span>Add</span>
      </button>
      <div ref={menu} id="add-product" popover="auto" className="menu" onToggle={(event) => (event.newState === "open" ? placeBy(button.current, menu.current) : undefined)}>
        <div className="add-shapes">{shapes.map(row)}</div>
        <p>Studio models</p>
        <div className="add-shapes">{samples.map(row)}</div>
        <button type="button" className="btn" onClick={choose(onOpen)}>
          <FolderOpen size={18} aria-hidden="true" />
          Open GLB
        </button>
      </div>
    </>
  );
}

function Settings({ product, full, missing, onOpen, onCopy, onRemove, onChange, onLabel, onPicture }: { product: Product; full: boolean } & Pick<Props, "missing" | "onOpen" | "onCopy" | "onRemove" | "onChange" | "onLabel" | "onPicture">) {
  const { id, kind } = product;
  const change = (next: Partial<Product>, what?: string) => onChange(id, next, what && `product-${what}-${id}`);
  const [bodyName, trimName] = partNames[kind];
  const paintable = kind === "camera" || kind === "headset" || kind === "vase";
  const model = kind === "model" ? files.model(product.file) : null;
  const round = kind === "bottle" || kind === "can";
  return (
    <>
      <div className="panel-title">
        <h2 data-user-content="">{nameOf(product)}</h2>
        <button type="button" className="icon-button" aria-label={t("Copy")} title={full ? t("There is room for {count} products. Remove one first.", { count: limits.products }) : t("Copy")} disabled={full} onClick={() => onCopy(id)}>
          <Copy size={18} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" aria-label={t("Remove")} title={t("Remove")} onClick={() => onRemove(id)}>
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>
      {sheetOf(kind, product.dims) ? <LabelEditor product={product} onLabel={(next, what) => onLabel(id, next, what && `label-${what}-${id}`)} onPicture={(file) => onPicture(id, file)} /> : null}
      <Group title="Measurements">
        {dims[kind].map((dim) => (
          <Range key={dim.key} name={dim.name} unit={dim.unit} min={dim.min} max={dim.max} value={product.dims[dim.key]} onChange={(value) => change({ dims: { ...product.dims, [dim.key]: value } }, dim.key)} />
        ))}
        {round ? null : <Range name="Turn" unit="°" min={-180} max={180} value={product.turn} onChange={(turn) => change({ turn }, "turn")} />}
        {round && product.label.art !== "none" ? <Range name="Turn the label" unit="°" min={-180} max={180} value={product.turn} onChange={(turn) => change({ turn }, "turn")} /> : null}
      </Group>
      {kind === "model" ? (
        <Group title="Colours">
          <Switch name="Material tint" checked={product.tint !== null} onChange={(on) => change({ tint: on ? product.body : null })} />
          {product.tint !== null ? <Colour name="Paint" value={product.tint} onChange={(tint) => change({ tint, body: tint }, "tint")} /> : null}
          {model ? <p className="fine">{plural(model.triangles, "{number} triangle", "{number} triangles", { number: model.triangles.toLocaleString(locale(), { numberingSystem: "latn" }) })}</p> : null}
          {product.file && missing.includes(product.file) ? (
            <>
              <p className="fine">This file is no longer on this device. Choose it again.</p>
              <button type="button" className="btn" onClick={() => onOpen(id)}>
                <FolderOpen size={18} aria-hidden="true" />
                Open GLB
              </button>
            </>
          ) : null}
        </Group>
      ) : (
        <Group title="Colours">
          <Colour name={bodyName} value={product.body} onChange={(body) => change({ body }, "body")} />
          {trimName ? <Colour name={trimName} value={product.trim} onChange={(trim) => change({ trim }, "trim")} /> : null}
          {paintable ? null : <Choice label="Surface" options={finishes.filter((finish) => finish !== "glass" || kind === "bottle").map((finish) => ({ id: finish, name: finishNames[finish] }))} value={product.finish} onChange={(finish) => change({ finish })} />}
        </Group>
      )}
      <Group title="Place on the table">
        <Range name="Sideways" unit="mm" min={ranges.product.x[0]} max={ranges.product.x[1]} value={product.x} onChange={(x) => change({ x }, "x")} />
        <Range name="Forward" unit="mm" min={ranges.product.z[0]} max={ranges.product.z[1]} value={product.z} onChange={(z) => change({ z }, "z")} />
      </Group>
    </>
  );
}
