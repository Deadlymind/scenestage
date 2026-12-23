import { locale, rtl, t } from "../i18n";

// Only our own error messages are safe to look up in the UI dictionary.
export class SceneError extends Error {
  name = "SceneError";
}

export const formats = {
  "1:1": 1,
  "4:3": 4 / 3,
  "16:9": 16 / 9,
  "4:5": 0.8,
  "9:16": 9 / 16,
};
export const presets = {
  Daylight: ["#fcf5e4", "#d4baa0", "#fff4e8", "#f0f6ff"],
  Arctic: ["#e5f9ff", "#94c5e9", "#f8ffff", "#e7dbff"],
  Plum: ["#d9c5fe", "#6a6199", "#fff0f5", "#acd5ff"],
  Mint: ["#e9f6e5", "#9ac9b6", "#ffffe5", "#e3f8ff"],
  Midnight: ["#3c435b", "#10141e", "#bddbff", "#ff8759"],
  Studio: ["#ffffff", "#ffffff", "#ffffff", "#ffffff"],
};
export const views = {
  Front: [0, 0],
  Side: [90, 0],
  Back: [180, 0],
  Top: [0, 90],
  "¾ view": [35, 24],
} as const;
export const centered = { zoom: 100, x: 0, y: 0 };
export const defaults = {
  angle: 28,
  tilt: 16,
  ...centered,
  light: -38,
  height: 48,
  rimPower: 100,
  fill: 100,
  power: 100,
  gradient: 10,
  shadow: true,
  tone: "#bd522a",
  tint: false,
  backdrop: presets.Daylight[0],
  floor: presets.Daylight[1],
  key: presets.Daylight[2],
  rim: presets.Daylight[3],
  format: "4:3" as keyof typeof formats,
  transparent: false,
};
export type Settings = typeof defaults;
// Enclose the normalized model throughout the orbit, including deep or boxy
// objects. The limiting field of view in portrait is horizontal.
export function orbitDistance(radius: number, aspect: number) {
  const tangent = Math.tan(Math.PI / 12) * Math.min(1, aspect);
  return radius / Math.sin(Math.atan(0.88 * tangent));
}
function filePart(value: string) {
  return value
    .replace(/\.glb$/i, "")
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, "-")
    .slice(0, 70)
    .replace(/^-+|-+$/g, "");
}
export function filename(model: string, suffix: string) {
  const stem = filePart(model) || filePart(t("product")) || "product";
  return stem + "-" + suffix;
}
export function viewerFilename(model: string) {
  const label = filePart(t("turntable")) || "turntable";
  return filename(model, label + ".html");
}
export function dimensions(frame: keyof typeof formats, pixels: number) {
  const ratio = formats[frame];
  return ratio >= 1
    ? { w: pixels, h: Math.round(pixels / ratio) }
    : { w: Math.round(pixels * ratio), h: pixels };
}
function sceneJSON(bytes: Uint8Array) {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new SceneError(
      "Invalid GLB scene definition. Export the model again.",
    );
  }
}
const widths = new Map([
  ["SCALAR", 1],
  ["VEC2", 2],
  ["VEC3", 3],
  ["VEC4", 4],
  ["MAT2", 4],
  ["MAT3", 9],
  ["MAT4", 16],
]);
export function checkGLB(bytes: ArrayBuffer) {
  if (bytes.byteLength > 60 * 1024 * 1024)
    throw new SceneError("Choose a GLB file no larger than 60 MB.");
  if (bytes.byteLength < 24)
    throw new SceneError("Choose a binary glTF 2.0 file (.glb).");
  const v = new DataView(bytes);
  if (
    v.getUint32(0, true) !== 0x46546c67 ||
    v.getUint32(4, true) !== 2 ||
    v.getUint32(8, true) !== bytes.byteLength ||
    v.getUint32(16, true) !== 0x4e4f534a
  )
    throw new SceneError("Choose a binary glTF 2.0 file (.glb).");
  const n = v.getUint32(12, true);
  if (n > bytes.byteLength - 20 || n > 8_000_000)
    throw new SceneError("Invalid or unusually large scene definition.");
  const doc = sceneJSON(new Uint8Array(bytes, 20, n));
  if (!Array.isArray(doc?.meshes) || !doc.meshes.length)
    throw new SceneError("This GLB contains no meshes.");
  for (const item of [...(doc.images || []), ...(doc.buffers || [])]) {
    if (
      item.uri !== undefined &&
      (typeof item.uri !== "string" ||
        !/^data:(image\/(webp|png|jpeg|avif)|application\/(octet-stream|gltf-buffer));base64,/i.test(
          item.uri,
        ))
    )
      throw new SceneError(
        "External files are disabled. Export a GLB with embedded textures.",
      );
  }
  if (
    doc.extensionsUsed?.includes("KHR_draco_mesh_compression") ||
    doc.extensionsRequired?.some((name: string) =>
      [
        "KHR_draco_mesh_compression",
        "EXT_meshopt_compression",
        "KHR_meshopt_compression",
        "KHR_texture_basisu",
      ].includes(name),
    )
  )
    throw new SceneError(
      "Export your model without Draco, meshopt or KTX2 compression.",
    );
  if (
    doc.nodes?.length > 12000 ||
    doc.images?.length > 150 ||
    doc.meshes.length > 5000 ||
    doc.accessors?.some((a: { count: number }) => a.count > 8_000_000)
  )
    throw new SceneError("Use a smaller GLB with fewer meshes or textures.");
  if (doc.asset?.version !== "2.0")
    throw new SceneError("Choose a binary glTF 2.0 file (.glb).");
  if (
    n % 4 ||
    (20 + n < bytes.byteLength &&
      (28 + n > bytes.byteLength ||
        v.getUint32(24 + n, true) !== 0x004e4942 ||
        v.getUint32(20 + n, true) > bytes.byteLength - 28 - n))
  )
    throw new SceneError("This GLB has a damaged binary chunk.");
  // Sparse accessors and repeated instances can be much larger than the file.
  let values = 0;
  for (const a of doc.accessors ?? []) {
    const width = widths.get(a.type);
    if (!width || !Number.isSafeInteger(a.count) || a.count <= 0)
      throw new SceneError("Invalid model attribute.");
    values += width * a.count;
    if (values > 48_000_000)
      throw new SceneError("Use a smaller GLB with fewer meshes or textures.");
  }
  const meshes = doc.meshes.map(
    (mesh: {
      primitives: {
        indices?: number;
        attributes: { POSITION: number };
        mode?: number;
      }[];
    }) => {
      let triangles = 0;
      for (const primitive of mesh.primitives) {
        const mode = primitive.mode ?? 4;
        if (mode < 4) continue;
        const position = doc.accessors?.[primitive.attributes?.POSITION];
        const vertices =
          doc.accessors?.[primitive.indices ?? primitive.attributes?.POSITION]
            ?.count;
        if (
          position?.type !== "VEC3" ||
          !vertices ||
          vertices < 3 ||
          (mode === 4 && vertices % 3)
        )
          throw new SceneError("Missing triangle geometry.");
        triangles += mode === 4 ? Math.ceil(vertices / 3) : vertices - 2;
      }
      return triangles;
    },
  );
  let triangles = 0;
  const visited = new Set<number>();
  function visit(id: number, depth: number) {
    const node = doc.nodes?.[id];
    if (!node || visited.has(id) || depth > 256)
      throw new SceneError("Invalid or excessively deep model hierarchy.");
    visited.add(id);
    if (node.mesh !== undefined) {
      const instancing = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
      const instances = instancing
        ? doc.accessors?.[Number(Object.values(instancing)[0])]?.count
        : 1;
      triangles += meshes[node.mesh] * instances;
      if (
        !Number.isSafeInteger(triangles) ||
        triangles > 2_000_000 ||
        instances > 100_000
      )
        throw new SceneError(
          "Choose a GLB with visible meshes and at most 2 million triangles.",
        );
    }
    for (const child of node.children ?? []) visit(child, depth + 1);
  }
  let visible = false;
  for (const [index, scene] of (doc.scenes ?? []).entries()) {
    triangles = 0;
    visited.clear();
    for (const id of scene.nodes ?? []) visit(id, 0);
    if (index === (doc.scene ?? 0)) visible = triangles > 0;
  }
  if (!visible) throw new SceneError("This model has no visible geometry.");
}
function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function showcase(images: string[]) {
  if (
    !images.length ||
    images.some(
      (s) => !/^data:image\/(webp|png);base64,[a-zA-Z0-9+/=]+$/.test(s),
    )
  )
    throw Error("Invalid frame");
  // Keep translated strings in escaped HTML. The script reads labels from the DOM.
  const label = (key: string) => escapeHtml(t(key));
  return `<!doctype html><html lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${label("Product turntable")}</title>
<style>*{box-sizing:border-box}body{margin:0;background:#13161c;color:#eee;font:15px system-ui;display:grid;place-content:center;gap:22px;min-height:100svh}
img{display:block;max-width:94vw;max-height:80svh;touch-action:none;cursor:grab;margin:auto;border-radius:12px}nav{display:flex;flex-wrap:wrap;max-width:94vw;align-items:center;justify-content:center;gap:12px;text-align:center;overflow-wrap:anywhere}button{border:1px solid #68707f;border-radius:25px;padding:9px 14px;background:#212832;color:white;font:inherit;cursor:pointer}input{max-width:30vw}
</style><img draggable="false" alt="${label("360° product view. Drag or use the arrow keys to rotate.")}"><nav><button id="play" data-pause="${label("Pause")}">${label("Play")}</button><input dir="ltr" aria-label="${label("Rotation")}" type="range" min="0" value="0"><span>${label("Drag to rotate")}</span></nav>
<script>
const frames=${JSON.stringify(images)}, img=document.querySelector("img"),slider=document.querySelector("input"),button=document.querySelector("button");
const playLabel=button.textContent,pauseLabel=button.dataset.pause;
let i=0,t=0,start;slider.max=frames.length-1;
function go(k){i=(k%frames.length+frames.length)%frames.length;slider.value=i;img.src=frames[i]}
function stop(){clearInterval(t);t=0;button.textContent=playLabel}
button.onclick=()=>{if(t)stop();else{button.textContent=pauseLabel;t=setInterval(()=>go(i+1),100)}};
img.onpointerdown=e=>{if(!e.isPrimary||e.button!==0||start)return;stop();img.setPointerCapture(e.pointerId);start=[e.clientX,i,e.pointerId]};
img.onlostpointercapture=e=>{if(start&&start[2]===e.pointerId)start=null};
img.onpointermove=e=>{if(start&&start[2]===e.pointerId&&img.hasPointerCapture(e.pointerId))go(start[1]+Math.round((start[0]-e.clientX)*frames.length/img.width))};
slider.oninput=()=>{stop();go(+slider.value)};
document.onkeydown=e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();stop();go(i+(e.key==="ArrowRight"?1:-1))}};
go(0);
</script></html>`;
}
