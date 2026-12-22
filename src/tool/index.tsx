"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import { plural, rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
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
  centered,
  filename,
  formats,
  dimensions,
  presets,
  views,
  showcase,
  SceneError,
  viewerFilename,
  type Settings,
} from "./scene";
import { clamp, download, raster } from "./util";
import "./studio.css";

type Engine = ReturnType<typeof studio>;
type Progress = string | { current: number; total: number };
const examples = ["Camera", "Headset", "Vase"];
const formatsOut = { PNG: "image/png", WebP: "image/webp", JPEG: "image/jpeg" };

// An uploaded name always ends in .glb. Keep it out of the dictionary.
function modelLabel(name: string) {
  return examples.includes(name) ? t(name) : name;
}

export default function SceneStage() {
  const lang = useLocale();
  const numbers = useMemo(() => {
    const integer = new Intl.NumberFormat(lang, { useGrouping: false });
    const percent = new Intl.NumberFormat(lang, { style: "percent" });
    const degrees = new Intl.NumberFormat(lang, {
      style: "unit",
      unit: "degree",
      unitDisplay: "narrow",
    });
    return { integer, percent, degrees };
  }, [lang]);
  function dimensionsLabel(width: number, height: number) {
    const value =
      numbers.integer.format(width) + " × " + numbers.integer.format(height);
    // Width always precedes height, including inside right-to-left sentences.
    return rtl() ? "\u2066" + value + "\u2069" : value;
  }
  const engine = useRef<Engine | null>(null),
    preview = useRef<HTMLCanvasElement>(null),
    file = useRef<HTMLInputElement>(null);
  const drag = useRef<number[] | null>(null);
  const cancel = useRef(false);
  const [s, set] = useState(defaults),
    [name, choose] = useState("Camera"),
    [faces, count] = useState(0),
    [size, pixels] = useState(1600);
  const [imageType, setType] = useState<keyof typeof formatsOut>("PNG");
  const [steps, setSteps] = useState(24);
  const [previewPixels, setPreviewPixels] = useState(0);
  const [working, status] = useState<Progress>("Preparing studio…"),
    [error, notify] = useState(""),
    [playing, play] = useState(false);
  const busy = !!working,
    disabled = busy || !faces;
  const { w, h } = dimensions(s.format, size);
  const displayName = modelLabel(name);
  const triangleLabel = useMemo(
    () =>
      plural(faces, "{number} triangle", "{number} triangles", {
        number: faces.toLocaleString(lang),
      }),
    [faces, lang],
  );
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
            e instanceof SceneError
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
    const target = preview.current;
    if (!target) return;
    const observer = new ResizeObserver(() => {
      setPreviewPixels(
        Math.min(
          1650,
          Math.max(
            520,
            Math.round(
              Math.max(target.clientWidth, target.clientHeight) *
                Math.min(2, devicePixelRatio),
            ),
          ),
        ),
      );
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!faces || busy || !previewPixels || !preview.current || !engine.current)
      return;
    try {
      engine.current.paint(s, preview.current, previewPixels);
    } catch (e) {
      play(false);
      notify(
        e instanceof SceneError
          ? e.message
          : "Preview failed. Try a simpler model or reload the page.",
      );
    }
  }, [s, faces, busy, previewPixels, lang]);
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
      ...centered,
      tint: false,
    });
  }
  async function open(f: File) {
    const api = engine.current;
    if (!api || busy) return;
    play(false);
    notify("");
    status("Opening model…");
    try {
      const total = await api.load(f);
      if (api !== engine.current) return;
      count(total);
      choose(f.name);
      patch({ angle: 22, tilt: 15, ...centered, tint: false });
    } catch (e) {
      notify(
        e instanceof SceneError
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
    cancel.current = false;
    const c = document.createElement("canvas");
    try {
      if (html) {
        const frames: string[] = [];
        for (let i = 0; i < steps; i++) {
          status({ current: i + 1, total: steps });
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
          if (api !== engine.current || cancel.current) return;
          api.paint({ ...s, angle: s.angle + (i * 360) / steps }, c, 840);
          frames.push(c.toDataURL("image/webp", 0.87));
        }
        download(
          showcase(frames),
          viewerFilename(modelLabel(name)),
          "text/html",
        );
      } else {
        api.paint(s, c, size);
        if (imageType === "JPEG" && s.transparent) {
          const ctx = c.getContext("2d")!;
          ctx.globalCompositeOperation = "destination-over";
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
        }
        const blob = await raster(c, formatsOut[imageType]);
        if (api !== engine.current) return;
        const ext =
          blob.type === "image/jpeg"
            ? "jpg"
            : blob.type === "image/webp"
              ? "webp"
              : "png";
        download(blob, filename(modelLabel(name), w + "x" + h + "." + ext));
        if (blob.type !== formatsOut[imageType])
          notify(
            "Your browser saved a PNG because the selected format is unavailable.",
          );
      }
    } catch (e) {
      notify(
        e instanceof SceneError
          ? e.message
          : "Rendering failed. Try reducing the output resolution or model complexity.",
      );
    } finally {
      c.width = 1;
      c.height = 1;
      api.trim();
      status("");
    }
  }
  function range(
    key:
      | "tilt"
      | "angle"
      | "zoom"
      | "light"
      | "power"
      | "height"
      | "fill"
      | "rimPower"
      | "x"
      | "y"
      | "gradient",
    label: string,
    min: number,
    max: number,
    suffix = "°",
  ) {
    const value = Math.round(s[key]);
    const formatted =
      suffix === "%"
        ? numbers.percent.format(value / 100)
        : numbers.degrees.format(value);
    const caption = t(label);
    return (
      <label translate="no">
        <span className="tools end">
          {caption}
          <span className="code">{formatted}</span>
        </span>
        <input
          type="range"
          aria-label={caption}
          aria-valuetext={formatted}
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
          <p>
            Set the lighting, frame your 3D model and share an interactive 360° view.
          </p>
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
            translate="no"
            disabled={disabled}
            onClick={() => output(false)}
          >
            <Download />
            {t(`Export ${imageType}`)}
          </button>
        </div>
      </div>
      {error && (
        <p className="message" role="alert" translate="no">
          {t(error)}
        </p>
      )}
      <div className="deck">
        <div className="stack">
          <div className="card">
            <div className="bar">
              <div className="tools">
                <Box />
                <b
                  className="file"
                  title={displayName}
                  translate="no"
                  dir="auto"
                >
                  {displayName}
                </b>
                <span className="code" translate="no">
                  {triangleLabel}
                </span>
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
                translate="no"
                aria-label={t(
                  "Product preview. Drag or use the arrow keys to orbit. Press Home to fit.",
                )}
                tabIndex={disabled ? -1 : 0}
                ref={preview}
                style={{
                  aspectRatio: formats[s.format],
                  width:
                    "min(100%, calc(" +
                    formats[s.format] +
                    " * var(--preview-height, 59vh)))",
                  height: "auto",
                }}
                onKeyDown={(e) => {
                  if (disabled || e.ctrlKey || e.altKey || e.metaKey) return;
                  const step = e.shiftKey ? 15 : 5;
                  if (e.key === "Home") patch(centered);
                  else if (e.key === "ArrowLeft" || e.key === "ArrowRight")
                    patch({
                      angle:
                        (s.angle +
                          (e.key === "ArrowLeft" ? -step : step) +
                          360) %
                        360,
                    });
                  else if (e.key === "ArrowUp" || e.key === "ArrowDown")
                    patch({
                      tilt: clamp(
                        s.tilt + (e.key === "ArrowUp" ? step : -step),
                        0,
                        90,
                      ),
                    });
                  else return;
                  play(false);
                  e.preventDefault();
                }}
                onPointerDown={(e) => {
                  if (disabled || !e.isPrimary || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  play(false);
                  drag.current = [e.clientX, e.clientY, s.angle, s.tilt];
                }}
                onLostPointerCapture={(e) => {
                  if (e.isPrimary) drag.current = null;
                }}
                onPointerMove={(e) => {
                  if (
                    !drag.current ||
                    disabled ||
                    !e.isPrimary ||
                    !e.currentTarget.hasPointerCapture(e.pointerId)
                  )
                    return;
                  const [x, y, angle, tilt] = drag.current;
                  patch({
                    angle: (angle - (e.clientX - x) * 0.48 + 3600) % 360,
                    tilt: clamp(
                      Math.round(tilt + (e.clientY - y) * 0.35),
                      0,
                      90,
                    ),
                  });
                }}
              />
              {working && (
                <span className="loading" role="status" translate="no">
                  {typeof working === "string"
                    ? t(working)
                    : t("Rendering view {current} of {total}", {
                        current: numbers.integer.format(working.current),
                        total: numbers.integer.format(working.total),
                      })}
                  {typeof working !== "string" && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        cancel.current = true;
                      }}
                    >
                      {t("Cancel")}
                    </button>
                  )}
                </span>
              )}
            </div>
            <div className="bar">
              <div className="tools">
                <button
                  type="button"
                  className="btn"
                  translate="no"
                  disabled={disabled}
                  onClick={() => play(!playing)}
                >
                  {playing ? <Pause /> : <Play />}
                  {playing ? t("Pause") : t("Spin")}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={disabled}
                  title="Center the model and fit the full rotation"
                  onClick={() => patch(centered)}
                >
                  Fit
                </button>
                <button
                  type="button"
                  className="tool"
                  disabled={disabled}
                  aria-label="Reset shot"
                  onClick={() => {
                    play(false);
                    notify("");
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
              <div className="panes views">
                {Object.entries(views).map(([view, [angle, tilt]]) => (
                  <button
                    type="button"
                    key={view}
                    translate="no"
                    disabled={disabled}
                    aria-pressed={s.angle % 360 === angle && s.tilt === tilt}
                    onClick={() => {
                      play(false);
                      patch({ angle, tilt });
                    }}
                  >
                    {t(view)}
                  </button>
                ))}
              </div>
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
                    translate="no"
                    disabled={disabled}
                    aria-pressed={name === n}
                    onClick={() => sample(n)}
                  >
                    {modelLabel(n)}
                  </button>
                ))}
              </div>
            </div>
            <p className="hint">
              Drop a GLB file onto the preview to use your own model. Files can
              be up to 60 MB and contain up to 2 million triangles. Embed the
              textures and leave the geometry uncompressed. Animated models
              appear in their starting pose.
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
                    translate="no"
                    aria-pressed={
                      s.backdrop === backdrop &&
                      s.floor === floor &&
                      s.key === key &&
                      s.rim === rim &&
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
                    {t(n)}
                  </button>
                ),
              )}
            </div>
            <div className="tools end">
              <div className="tools">
                <input
                  aria-label="Backdrop top"
                  title="Backdrop top"
                  type="color"
                  disabled={s.transparent}
                  value={s.backdrop}
                  onChange={(e) => patch({ backdrop: e.target.value })}
                />
                <input
                  aria-label="Backdrop bottom"
                  title="Backdrop bottom"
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
              <div className="tools">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={s.tint}
                    onChange={(e) => patch({ tint: e.target.checked })}
                  />
                  Tint
                </label>
                <input
                  aria-label="Material tint"
                  title="Material tint"
                  type="color"
                  value={s.tone}
                  onChange={(e) => patch({ tone: e.target.value, tint: true })}
                />
              </div>
            </div>
            <details className="advanced">
              <summary>More lighting</summary>
              <div className="part">
                <div className="tools end">
                  <label className="check">
                    Key light
                    <input
                      type="color"
                      title="Key light"
                      value={s.key}
                      onChange={(e) => patch({ key: e.target.value })}
                    />
                  </label>
                  <label className="check">
                    Rim light
                    <input
                      type="color"
                      title="Rim light"
                      value={s.rim}
                      onChange={(e) => patch({ rim: e.target.value })}
                    />
                  </label>
                </div>
                {range("height", "Light elevation", 15, 85)}
                {range("rimPower", "Rim intensity", 0, 200, "%")}
                {range("fill", "Ambient fill", 0, 200, "%")}
                {!s.transparent &&
                  range("gradient", "Backdrop angle", -180, 180)}
              </div>
            </details>
          </div>
          <div className="part">
            <h2>Camera settings</h2>
            {range("angle", "Orbit", 0, 360)}
            {range("tilt", "Elevation", 0, 90)}
            {range("zoom", "Zoom", 55, 180, "%")}
            <details className="advanced">
              <summary>Position</summary>
              <div className="part">
                {range("x", "Horizontal offset", -45, 45, "%")}
                {range("y", "Vertical offset", -45, 45, "%")}
              </div>
            </details>
          </div>
          <div className="part">
            <label>
              Image format
              <select
                className="field"
                value={imageType}
                onChange={(e) =>
                  setType(e.target.value as keyof typeof formatsOut)
                }
              >
                {Object.keys(formatsOut).map((type) => (
                  <option key={type} value={type} translate="no">
                    {type}
                  </option>
                ))}
              </select>
            </label>
            {imageType === "JPEG" && s.transparent && (
              <p className="hint" translate="no">
                {t("JPEG replaces transparency with white.")}
              </p>
            )}
            <label>
              <span translate="no">{t(`${imageType} resolution`)}</span>
              <select
                className="field"
                value={size}
                onChange={(e) => pixels(+e.target.value)}
              >
                {[800, 1600, 2400, 3200].map((px) => {
                  const r = dimensions(s.format, px);
                  return (
                    <option value={px} key={px} translate="no">
                      {dimensionsLabel(r.w, r.h)} {t("px")}
                    </option>
                  );
                })}
              </select>
            </label>
            <label>
              HTML frames
              <select
                className="field"
                value={steps}
                onChange={(e) => setSteps(+e.target.value)}
              >
                {[12, 24, 36].map((value) => (
                  <option key={value} value={value} translate="no">
                    {numbers.integer.format(value)}
                  </option>
                ))}
              </select>
            </label>
            <p className="hint" translate="no">
              {t(
                "Save a {dimensions} {format} image or an interactive HTML viewer that works offline. Each of the {frames} frames measures {size} px on its longer side.",
                {
                  dimensions: dimensionsLabel(w, h),
                  format: imageType,
                  frames: numbers.integer.format(steps),
                  size: numbers.integer.format(840),
                },
              )}
            </p>
          </div>
        </fieldset>
      </div>
    </section>
  );
}
