"use client";
// Where the camera stands, what it sees and how it takes the picture.
import { Maximize, RotateCcw } from "lucide-react";
import { Range } from "@/parts/range";
import { views } from "@/stage/framing";
import { type Camera, type Format, formats, plainCamera, ranges, type StageSet, stops } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { Choice, Group } from "./fields";

/** The frame itself, in its true proportions. */
const frame = (format: Format) => {
  const ratio = formats[format];
  const [width, height] = ratio >= 1 ? [20, 20 / ratio] : [20 * ratio, 20];
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true">
      <rect x={12 - width / 2} y={12 - height / 2} width={width} height={height} fill="none" stroke="currentColor" strokeWidth={2} />
    </svg>
  );
};
const same = (camera: Camera, { turn, tilt }: { turn: number; tilt: number }) => Math.abs(camera.turn - turn) < 0.5 && Math.abs(camera.tilt - tilt) < 0.5;

type Props = { set: StageSet; onChange: (next: Partial<Camera>, label?: string) => void };

export function CameraPanel({ set, onChange }: Props) {
  useLocale();
  const { camera } = set;
  const range = ranges.camera;
  return (
    <>
      <Group title="Frame">
        <Choice label="Image format" className="choice-icons" options={(Object.keys(formats) as Format[]).map((format) => ({ id: format, name: format, icon: frame(format) }))} value={camera.format} onChange={(format) => onChange({ format })} />
      </Group>
      <Group title="Viewpoint">
        <div className="views">
          {Object.entries(views).map(([name, view]) => (
            <button key={name} type="button" aria-pressed={same(camera, view)} onClick={() => onChange(view)}>
              {name}
            </button>
          ))}
        </div>
        <Range name="Orbit" unit="°" min={range.turn[0]} max={range.turn[1]} value={camera.turn} onChange={(turn) => onChange({ turn }, "turn")} />
        <Range name="Elevation" unit="°" min={range.tilt[0]} max={range.tilt[1]} value={camera.tilt} onChange={(tilt) => onChange({ tilt }, "turn")} />
        <Range name="Zoom" unit="%" min={range.zoom[0]} max={range.zoom[1]} value={camera.zoom} onChange={(zoom) => onChange({ zoom }, "zoom")} />
        <Range name="Horizontal offset" unit="%" min={range.x[0]} max={range.x[1]} value={camera.x} onChange={(x) => onChange({ x }, "move")} />
        <Range name="Vertical offset" unit="%" min={range.y[0]} max={range.y[1]} value={camera.y} onChange={(y) => onChange({ y }, "move")} />
        <div className="row-tools">
          <button type="button" className="btn" onClick={() => onChange({ zoom: 100, x: 0, y: 0 })}>
            <Maximize size={18} aria-hidden="true" />
            Fit
          </button>
          <button type="button" className="btn" onClick={() => onChange({ ...plainCamera, format: camera.format, kelvin: camera.kelvin })}>
            <RotateCcw size={18} aria-hidden="true" />
            Reset shot
          </button>
        </div>
      </Group>
      <Group title="Lens">
        <Range name="Focal length" unit="mm" min={range.lens[0]} max={range.lens[1]} value={camera.lens} onChange={(lens) => onChange({ lens }, "lens")} />
        <label className="select-field">
          <span>Depth of field</span>
          <select value={camera.stop} onChange={(event) => onChange({ stop: Number(event.target.value) })}>
            <option value={0}>Sharp everywhere</option>
            {[...stops].reverse().map((stop) => (
              <option key={stop} value={stop}>
                f/{stop}
              </option>
            ))}
          </select>
        </label>
      </Group>
      <Group title="Exposure">
        <Range name="White balance" unit="K" step={50} min={range.kelvin[0]} max={range.kelvin[1]} value={camera.kelvin} track="linear-gradient(to right, #8FB8F2, #F4F2EE 52%, #F2A65A)" onChange={(kelvin) => onChange({ kelvin }, "kelvin")} />
        <Range name="Brightness" unit="EV" step={0.1} min={range.exposure[0]} max={range.exposure[1]} value={camera.exposure} onChange={(exposure) => onChange({ exposure }, "exposure")} />
      </Group>
    </>
  );
}
