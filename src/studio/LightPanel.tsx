"use client";
// The lamps, one at a time, and the light of the room.
import { Plus, Trash2 } from "lucide-react";
import { t } from "@/i18n";
import { Range } from "@/parts/range";
import { gels, lampNames } from "@/stage/names";
import { type Lamp, type LampShape, lampShapes, limits, ranges, type StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { Choice, Colour, Group, Switch } from "./fields";

const icons: Record<LampShape, string> = {
  softbox: "M4 7h16v10H4z",
  strip: "M9.500 3h5v18h-5z",
  round: "M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z",
  spot: "M9 4h6l1 6H8zM8 12h8l4 8H4z",
};
const icon = (shape: LampShape) => (
  <svg viewBox="0 0 24 24" width={24} height={24} fill="currentColor" aria-hidden="true">
    <path d={icons[shape]} />
  </svg>
);

type Props = {
  set: StageSet;
  chosen: string | null;
  onChoose: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onChange: (id: string, next: Partial<Lamp>, label?: string) => void;
  onRoom: (next: Partial<Pick<StageSet, "fill" | "floor">>, label?: string) => void;
};

export function LightPanel({ set, chosen, onChoose, onAdd, onRemove, onChange, onRoom }: Props) {
  useLocale();
  const full = set.lamps.length >= limits.lamps;
  const lamp = set.lamps.find((one) => one.id === chosen);
  return (
    <>
      <div className="tiles">
        {set.lamps.map((one, index) => (
          <button key={one.id} type="button" className="tile" data-off={!one.on || undefined} aria-pressed={one.id === chosen} onClick={() => onChoose(one.id)}>
            <span className="tile-lamp" style={{ background: one.colour }}>
              <b>{index + 1}</b>
            </span>
            <span>{lampNames[one.shape]}</span>
          </button>
        ))}
        <button type="button" className="tile tile-add" disabled={full} title={full ? t("There is room for {count} lamps. Remove one first.", { count: limits.lamps }) : undefined} onClick={onAdd}>
          <Plus size={24} aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>
      {lamp ? <Settings key={lamp.id} lamp={lamp} onRemove={onRemove} onChange={onChange} /> : <p className="panel-hint">{set.lamps.length ? "Choose a lamp here or on the plan to change it." : "No lamp is standing. Only the light of the room reaches the products."}</p>}
      <Group title="Light of the room">
        <Range name="Ambient fill" unit="%" min={ranges.fill[0]} max={ranges.fill[1]} value={set.fill} onChange={(fill) => onRoom({ fill }, "fill")} />
        <Switch name="Shadows" checked={set.floor.shadows} onChange={(shadows) => onRoom({ floor: { ...set.floor, shadows } })} />
      </Group>
    </>
  );
}

function Settings({ lamp, onRemove, onChange }: { lamp: Lamp } & Pick<Props, "onRemove" | "onChange">) {
  const { id } = lamp;
  const change = (next: Partial<Lamp>, what?: string) => onChange(id, next, what && `lamp-${what}-${id}`);
  const range = ranges.lamp;
  return (
    <>
      <div className="panel-title">
        <h2>{lampNames[lamp.shape]}</h2>
        <Switch name="On" checked={lamp.on} onChange={(on) => change({ on })} />
        <button type="button" className="icon-button" aria-label={t("Remove")} title={t("Remove")} onClick={() => onRemove(id)}>
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>
      <Group title="Lamp">
        <Choice label="Shape" className="choice-icons" options={lampShapes.map((shape) => ({ id: shape, name: lampNames[shape], icon: icon(shape) }))} value={lamp.shape} onChange={(shape) => change({ shape, beam: shape === "spot" ? Math.min(lamp.beam, 34) : Math.max(lamp.beam, 90) })} />
        <Colour name="Gel" value={lamp.colour} swatches={gels} onChange={(colour) => change({ colour }, "colour")} />
        <Range name="Power" unit="%" min={range.power[0]} max={range.power[1]} value={lamp.power} onChange={(power) => change({ power }, "power")} />
        <Range name="Size" unit="cm" min={range.size[0] / 10} max={range.size[1] / 10} value={lamp.size / 10} onChange={(size) => change({ size: size * 10 }, "size")} />
        <Range name="Beam" unit="°" min={range.beam[0]} max={range.beam[1]} value={lamp.beam} onChange={(beam) => change({ beam }, "beam")} />
      </Group>
      <Group title="Where it stands">
        <Range name="Light angle" unit="°" min={range.angle[0]} max={range.angle[1]} value={lamp.angle} onChange={(angle) => change({ angle }, "place")} />
        <Range name="Height" unit="°" min={range.height[0]} max={range.height[1]} value={lamp.height} onChange={(height) => change({ height }, "height")} />
        <Range name="Distance" unit="cm" min={range.distance[0] / 10} max={range.distance[1] / 10} value={lamp.distance / 10} onChange={(distance) => change({ distance: distance * 10 }, "place")} />
      </Group>
    </>
  );
}
