// The 360° page: one HTML file with all pictures inside, that turns the
// product without any connection.
import { locale, rtl, t } from "@/i18n";

const escaped = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

export type ViewerLook = { paper: string; ink: string };

/** `images` are data URLs, in the order in which the product turns. */
export function viewer(images: readonly string[], look: ViewerLook = { paper: "#0C1518", ink: "#E6F0F1" }, title = ""): string {
  if (!images.length || images.some((source) => !/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(source))) throw new Error("Invalid frame");
  const colours = [look.paper, look.ink].map((colour) => (/^#[0-9a-f]{6}$/i.test(colour) ? colour : "#808080"));
  // Translated words go into escaped HTML; the script only reads them from the page.
  const say = (key: string) => escaped(t(key));
  return `<!doctype html><html lang="${escaped(locale())}" dir="${rtl() ? "rtl" : "ltr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title ? escaped(title) : say("Product turntable")}</title>
<style>:root{--paper:${colours[0]};--ink:${colours[1]}}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.4 system-ui,sans-serif;display:grid;grid-template-rows:1fr auto;min-height:100svh}
img{display:block;width:100%;height:calc(100svh - 84px);object-fit:contain;touch-action:pan-y;cursor:grab;user-select:none}img:active{cursor:grabbing}
nav{display:flex;align-items:center;justify-content:center;gap:16px;min-height:84px;padding:12px 20px;flex-wrap:wrap}
button{min-height:44px;min-width:96px;border:2px solid var(--ink);border-radius:22px;padding:0 18px;background:var(--ink);color:var(--paper);font:600 16px system-ui,sans-serif;cursor:pointer}
input{width:min(420px,50vw);min-height:44px;accent-color:var(--ink)}:focus-visible{outline:3px solid var(--ink);outline-offset:3px}span{opacity:.8}@media(max-width:560px){span{display:none}}
</style><img draggable="false" tabindex="0" alt="${say("360° product view. Drag or use the arrow keys to rotate.")}"><nav><button id="play" data-pause="${say("Pause")}">${say("Play")}</button><input dir="ltr" aria-label="${say("Rotation")}" type="range" min="0" value="0"><span>${say("Drag to rotate")}</span></nav>
<script>
const frames=${JSON.stringify(images)},img=document.querySelector("img"),slider=document.querySelector("input"),button=document.querySelector("button");
const playLabel=button.textContent,pauseLabel=button.dataset.pause;
let i=0,timer=0,start=null;slider.max=frames.length-1;
function go(k){i=(k%frames.length+frames.length)%frames.length;slider.value=i;img.src=frames[i]}
function stop(){clearInterval(timer);timer=0;button.textContent=playLabel}
button.onclick=()=>{if(timer)stop();else{button.textContent=pauseLabel;timer=setInterval(()=>go(i+1),Math.max(60,4000/frames.length))}};
img.onpointerdown=e=>{if(!e.isPrimary||e.button!==0||start)return;stop();img.setPointerCapture(e.pointerId);start=[e.clientX,i,e.pointerId]};
img.onlostpointercapture=e=>{if(start&&start[2]===e.pointerId)start=null};
img.onpointermove=e=>{if(start&&start[2]===e.pointerId&&img.hasPointerCapture(e.pointerId))go(start[1]+Math.round((e.clientX-start[0])*frames.length/Math.min(img.clientWidth,900)))};
slider.oninput=()=>{stop();go(+slider.value)};
document.onkeydown=e=>{if(e.target===slider)return;if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();stop();go(i+(e.key==="ArrowRight"?1:-1))}};
go(0);
</script></html>`;
}
