"use client";
import { useState, useEffect, useRef } from "react";
import {
  Aperture,
  Download,
  RotateCcw,
  Pause,
  Play,
  Upload,
  Orbit,
  Box,
  FileCode,
} from "lucide-react";
import type { studio } from "./renderer";
import {
  defaults,
  formats,
  dimensions,
  presets,
  showcase,
  type Settings,
} from "./scene";
import { clamp, download, raster } from "./util";
import "./studio.css";

type Engine = ReturnType<typeof studio>;
const examples = ["Camera", "Headset", "Vase"];
export default function SceneStage() {
  const engine = useRef<Engine | null>(null),
    preview = useRef<HTMLCanvasElement>(null),
    file = useRef<HTMLInputElement>(null);
  const drag = useRef<number[] | null>(null);
  const [s, set] = useState(defaults),
    [name, choose] = useState("Camera"),
    [faces, count] = useState(0),
    [size, pixels] = useState(1600);
  const [working, status] = useState("Preparing studio…"),
    [error, notify] = useState(""),
    [playing, play] = useState(false);
  const busy = !!working,
    disabled = busy || !faces;
  const { w, h } = dimensions(s.format, size);
  const patch = (change: Partial<Settings>) =>
    set((prev) => ({ ...prev, ...change }));
  useEffect(() => {
    let active = true;
    import("./renderer")
      .then(({ studio }) => {
        if (!active) return;
        engine.current = studio();
        count(engine.current.sample("Camera"));
        status("");
      })
      .catch((e) => {
        if (active) {
          notify(
            e instanceof Error
              ? e.message
              : "This browser does not support the 3D preview.",
          );
          status("");
        }
      });
    return () => {
      active = false;
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    if (!faces) return;
    let frame = 0;
    function render() {
      if (preview.current && engine.current) {
        const target = preview.current;
        const long = Math.min(
          1650,
          Math.max(
            520,
            Math.round(
              Math.max(target.clientWidth, target.clientHeight) *
                Math.min(2, devicePixelRatio),
            ),
          ),
        );
        engine.current.paint(s, target, long);
      }
    }
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    });
    if (preview.current) observer.observe(preview.current);
    render();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [s, faces, name]);
  useEffect(() => {
    if (!playing || busy) return;
    let frame = 0,
      previous = performance.now();
    function spin(time: number) {
      const dt = time - previous;
      if (dt > 32) {
        set((v) => ({
          ...v,
          angle: (v.angle + Math.min(dt, 80) * 0.028) % 360,
        }));
        previous = time;
      }
      frame = requestAnimationFrame(spin);
    }
    frame = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(frame);
  }, [playing, busy]);
  function sample(value: string) {
    if (!engine.current || busy) return;
    count(engine.current.sample(value));
    choose(value);
    notify("");
    play(false);
    patch({
      angle: value === "Headset" ? 48 : 28,
      tilt: 16,
      zoom: 100,
      tint: false,
    });
  }
  async function open(f: File) {
    if (!engine.current || busy) return;
    play(false);
    notify("");
    status("Opening model…");
    try {
      count(await engine.current.load(f));
      choose(f.name);
      patch({ angle: 22, tilt: 15, zoom: 100, tint: false });
    } catch (e) {
      notify(
        e instanceof Error && e.message.length < 140
          ? e.message
          : "Could not read this model. Check that it is an uncompressed GLB with embedded textures.",
      );
    } finally {
      status("");
    }
  }
  async function output(html: boolean) {
    const api = engine.current;
    if (!api || busy) return;
    play(false);
    notify("");
    status("Rendering…");
    const c = document.createElement("canvas");
    try {
      if (html) {
        const frames: string[] = [];
        for (let i = 0; i < 24; i++) {
          status("Rendering view " + (i + 1) + " of 24");
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
          api.paint({ ...s, angle: s.angle + i * 15 }, c, 840);
          frames.push(c.toDataURL("image/webp", 0.87));
        }
        download(showcase(frames), "turntable.html", "text/html");
      } else {
        api.paint(s, c, size);
        download(await raster(c), "product.png");
      }
    } catch {
      notify(
        "Rendering failed. Try reducing the output resolution or model complexity.",
      );
    } finally {
      status("");
    }
  }
  function range(
    key: "tilt" | "angle" | "zoom" | "light" | "power",
    label: string,
    min: number,
    max: number,
    suffix = "°",
  ) {
    return (
      <label>
        <span className="tools end">
          {label}
          <span className="code">
            {Math.round(s[key])}
            {suffix}
          </span>
        </span>
        <input
          type="range"
          min={min}
          max={max}
          value={s[key]}
          onChange={(e) => {
            if (key === "angle") play(false);
            patch({ [key]: Number(e.target.value) });
          }}
        />
      </label>
    );
  }
  return (
    <section className="scenestage">
      <div className="intro">
        <div>
          <h1>Product studio</h1>
          <p>Light a 3D model, frame the shot and share an interactive spin.</p>
        </div>
        <div className="tools">
          <input
            type="file"
            accept=".glb"
            hidden
            ref={file}
            onChange={(e) => {
              if (e.target.files?.[0]) open(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => file.current?.click()}
          >
            <Upload />
            Open GLB
          </button>
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => output(true)}
          >
            <FileCode />
            360° HTML
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={disabled}
            onClick={() => output(false)}
          >
            <Download />
            Export PNG
          </button>
        </div>
      </div>
      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
      <div className="deck">
        <div className="stack">
          <div className="card">
            <div className="bar">
              <div className="tools">
                <Box />
                <b className="file">{name}</b>
              </div>
              <div className="panes">
                {(Object.keys(formats) as (keyof typeof formats)[]).map((k) => (
                  <button
                    type="button"
                    key={k}
                    disabled={disabled}
                    aria-pressed={s.format === k}
                    onClick={() => patch({ format: k })}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="stage"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]);
              }}
            >
              <canvas
                aria-label="Product preview. Drag to change camera angle."
                ref={preview}
                style={{
                  aspectRatio: formats[s.format],
                  width: "min(100%, " + formats[s.format] * 59 + "vh)",
                  height: "auto",
                }}
                onPointerDown={(e) => {
                  if (disabled) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  play(false);
                  drag.current = [e.clientX, e.clientY, s.angle, s.tilt];
                }}
                onLostPointerCapture={() => {
                  drag.current = null;
                }}
                onPointerMove={(e) => {
                  if (!drag.current || disabled) return;
                  const [x, y, angle, tilt] = drag.current;
                  patch({
                    angle: (angle - (e.clientX - x) * 0.48 + 3600) % 360,
                    tilt: clamp(
                      Math.round(tilt + (e.clientY - y) * 0.35),
                      0,
                      85,
                    ),
                  });
                }}
              />
              {working && (
                <span className="loading" role="status">
                  {working}
                </span>
              )}
            </div>
            <div className="bar">
              <div className="tools">
                <button
                  type="button"
                  className="btn"
                  disabled={disabled}
                  onClick={() => play(!playing)}
                >
                  {playing ? <Pause /> : <Play />}
                  {playing ? "Pause" : "Spin"}
                </button>
                <button
                  type="button"
                  className="tool"
                  disabled={disabled}
                  aria-label="Reset shot"
                  onClick={() => {
                    play(false);
                    set(defaults);
                  }}
                >
                  <RotateCcw />
                </button>
              </div>
              <span className="tools hint">
                <Orbit />
                Drag to orbit
              </span>
              <span className="code">
                {faces.toLocaleString("en-US")} triangles
              </span>
            </div>
          </div>
          <div className="card controls">
            <div className="tools end">
              <h2>Studio models</h2>
              <div className="panes">
                {examples.map((n) => (
                  <button
                    type="button"
                    key={n}
                    disabled={disabled}
                    aria-pressed={name === n}
                    onClick={() => sample(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <p className="hint">
              Drop a GLB into the preview to use your own model. Up to 60 MB, 2
              million triangles and embedded textures. Use uncompressed
              geometry. Animated models are shown in their initial pose.
            </p>
          </div>
        </div>
        <fieldset className="card controls" disabled={disabled}>
          <div className="part">
            <div className="tools end">
              <h2>Light & backdrop</h2>
              <Aperture />
            </div>
            <div className="looks">
              {Object.entries(presets).map(
                ([n, [backdrop, floor, key, rim]]) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={
                      s.backdrop === backdrop &&
                      s.floor === floor &&
                      !s.transparent
                    }
                    onClick={() =>
                      patch({ backdrop, floor, key, rim, transparent: false })
                    }
                  >
                    <span
                      style={{
                        background:
                          "linear-gradient(140deg," +
                          backdrop +
                          "," +
                          floor +
                          ")",
                      }}
                    />
                    {n}
                  </button>
                ),
              )}
            </div>
            <div className="tools end">
              <div className="tools">
                <input
                  aria-label="Backdrop top"
                  type="color"
                  disabled={s.transparent}
                  value={s.backdrop}
                  onChange={(e) => patch({ backdrop: e.target.value })}
                />
                <input
                  aria-label="Backdrop bottom"
                  type="color"
                  disabled={s.transparent}
                  value={s.floor}
                  onChange={(e) => patch({ floor: e.target.value })}
                />
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={s.transparent}
                  onChange={(e) => patch({ transparent: e.target.checked })}
                />
                Transparent
              </label>
            </div>
            {range("light", "Light angle", -180, 180)}
            {range("power", "Intensity", 5, 200, "%")}
            <div className="tools end">
              <label className="check">
                <input
                  type="checkbox"
                  checked={s.shadow}
                  onChange={(e) => patch({ shadow: e.target.checked })}
                />
                Shadows
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={s.tint}
                  onChange={(e) => patch({ tint: e.target.checked })}
                />
                Tint
                <input
                  aria-label="Material tint"
                  type="color"
                  value={s.tone}
                  onChange={(e) => patch({ tone: e.target.value, tint: true })}
                />
              </label>
            </div>
          </div>
          <div className="part">
            <h2>Camera</h2>
            {range("angle", "Orbit", 0, 360)}
            {range("tilt", "Elevation", 0, 85)}
            {range("zoom", "Zoom", 55, 180, "%")}
          </div>
          <div className="part">
            <label>
              PNG resolution
              <select
                className="field"
                value={size}
                onChange={(e) => pixels(+e.target.value)}
              >
                {[800, 1600, 2400, 3200].map((px) => {
                  const r = dimensions(s.format, px);
                  return (
                    <option value={px} key={px}>
                      {r.w} × {r.h} px
                    </option>
                  );
                })}
              </select>
            </label>
            <p className="hint">
              {w} × {h} PNG or an offline HTML viewer with 24 interactive frames
              at 840 px on the long edge.
            </p>
          </div>
        </fieldset>
      </div>
    </section>
  );
}
