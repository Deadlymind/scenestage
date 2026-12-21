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
export const defaults = {
  angle: 28,
  tilt: 16,
  zoom: 100,
  light: -38,
  power: 100,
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
export function dimensions(frame: keyof typeof formats, pixels: number) {
  const ratio = formats[frame];
  return ratio >= 1
    ? { w: pixels, h: Math.round(pixels / ratio) }
    : { w: Math.round(pixels * ratio), h: pixels };
}
export function checkGLB(bytes: ArrayBuffer) {
  if (bytes.byteLength < 24 || bytes.byteLength > 60 * 1024 * 1024)
    throw Error("Choose a GLB under 60 MB.");
  const v = new DataView(bytes);
  if (
    v.getUint32(0, true) !== 0x46546c67 ||
    v.getUint32(4, true) !== 2 ||
    v.getUint32(8, true) !== bytes.byteLength ||
    v.getUint32(16, true) !== 0x4e4f534a
  )
    throw Error("Choose a binary glTF 2.0 file (.glb).");
  const n = v.getUint32(12, true);
  if (n > bytes.byteLength - 20 || n > 8_000_000)
    throw Error("Invalid or unusually large scene definition.");
  const doc = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 20, n)),
  );
  if (!doc?.meshes?.length) throw Error("This GLB contains no meshes.");
  for (const item of [...(doc.images || []), ...(doc.buffers || [])]) {
    if (
      item.uri &&
      !/^data:(image\/(webp|png|jpeg|avif)|application\/(octet-stream|gltf-buffer));base64,/i.test(
        item.uri,
      )
    )
      throw Error(
        "External files are disabled. Export a GLB with embedded textures.",
      );
  }
  const unsupported = [
    "KHR_draco_mesh_compression",
    "EXT_meshopt_compression",
    "KHR_meshopt_compression",
    "KHR_texture_basisu",
  ];
  if (
    doc.extensionsRequired?.some((name: string) => unsupported.includes(name))
  )
    throw Error(
      "Export your model without Draco, meshopt or KTX2 compression.",
    );
  if (
    doc.nodes?.length > 12000 ||
    doc.images?.length > 150 ||
    doc.meshes.length > 5000 ||
    doc.accessors?.some((a: { count: number }) => a.count > 8_000_000)
  )
    throw Error("Use a smaller GLB with fewer meshes or textures.");
}
export function showcase(images: string[]) {
  if (
    !images.length ||
    images.some(
      (s) => !/^data:image\/(webp|png);base64,[a-zA-Z0-9+/=]+$/.test(s),
    )
  )
    throw Error("Invalid frame");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Product turntable</title>
<style>*{box-sizing:border-box}body{margin:0;background:#13161c;color:#eee;font:15px system-ui;display:grid;place-content:center;gap:22px;min-height:100svh}
img{display:block;max-width:94vw;max-height:80svh;touch-action:none;cursor:grab;margin:auto;border-radius:12px}nav{display:flex;align-items:center;justify-content:center;gap:12px}button{border:1px solid #68707f;border-radius:25px;padding:9px 14px;background:#212832;color:white;font:inherit;cursor:pointer}input{max-width:30vw}
</style><img draggable="false" alt="Rotatable product presentation. Drag or press arrow keys."><nav><button id="play">Play</button><input aria-label="Rotation" type="range" min="0" value="0"><span>Drag to rotate</span></nav>
<script>
const frames=${JSON.stringify(images)}, img=document.querySelector("img"),slider=document.querySelector("input"),button=document.querySelector("button");
let i=0,t=0,start;slider.max=frames.length-1;
function go(k){i=(k%frames.length+frames.length)%frames.length;slider.value=i;img.src=frames[i]}
function stop(){clearInterval(t);t=0;button.textContent="Play"}
button.onclick=()=>{if(t)stop();else{button.textContent="Pause";t=setInterval(()=>go(i+1),100)}};
img.onpointerdown=e=>{stop();img.setPointerCapture(e.pointerId);start=[e.clientX,i]};
img.onpointermove=e=>{if(start&&img.hasPointerCapture(e.pointerId))go(start[1]+Math.round((start[0]-e.clientX)*frames.length/img.width))};
slider.oninput=()=>{stop();go(+slider.value)};
document.onkeydown=e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();stop();go(i+(e.key==="ArrowRight"?1:-1))}};
go(0);
</script></html>`;
}
