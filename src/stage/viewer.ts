// The 360° page: one HTML file with all pictures inside, that turns the
// product without any connection.
import { locale, rtl, t } from "@/i18n";

const escaped = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

export type ViewerLook = { paper: string; ink: string; /** The paper of the picture runs on to the edges of the window. */ endless?: boolean };
/** Behind the picture lies a blurred copy of the first one, its outermost pixels drawn out over the whole page. */
const runsOn = `
img{mask-image:linear-gradient(90deg,#0000,#000 9%,#000 91%,#0000),linear-gradient(#0000,#000 9%,#000 91%,#0000);mask-composite:intersect}
#turn::before{content:"";position:absolute;left:50%;top:50%;translate:-50% -50%;--x:calc(50vw - var(--wide)/2 + 60px);--y:calc(var(--free)/2 - var(--high)/2 + 144px);box-sizing:content-box;width:var(--wide);height:var(--high);border:solid #0000;border-width:var(--y) var(--x);border-image:var(--first) 1% fill/1 stretch;filter:blur(24px)}`;

/** `images` are data URLs, in the order in which the product turns. */
export function viewer(images: readonly string[], look: ViewerLook = { paper: "#0C1518", ink: "#E6F0F1" }, title = ""): string {
  if (!images.length || images.some((source) => !/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(source))) throw new Error("Invalid frame");
  const colours = [look.paper, look.ink].map((colour) => (/^#[0-9a-f]{6}$/i.test(colour) ? colour : "#808080"));
  // Translated words go into escaped HTML; the script only reads them from the page.
  const say = (key: string) => escaped(t(key));
  return `<!doctype html><html lang="${escaped(locale())}" dir="${rtl() ? "rtl" : "ltr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title ? escaped(title) : say("Product turntable")}</title>
<style>
:root{--paper:${colours[0]};--ink:${colours[1]};--tall:100vh;--free:calc(var(--tall) - 84px);--wide:min(100vw,calc(var(--free)*var(--ratio,1)));--high:calc(var(--wide)/var(--ratio,1))}@supports(height:100svh){:root{--tall:100svh}}*{box-sizing:border-box}
body{margin:0;height:var(--tall);overflow:hidden;display:grid;grid-template-rows:1fr 84px;background:var(--paper);color:var(--ink);font:16px/1.4 system-ui,sans-serif}
#turn{position:relative;display:grid;place-items:center;min-height:0;touch-action:pan-y;cursor:grab;user-select:none;outline-offset:-4px}#turn:active{cursor:grabbing}
img{position:relative;display:block;width:var(--wide);pointer-events:none}${look.endless ? runsOn : ""}
nav{position:relative;display:flex;align-items:center;justify-content:center;gap:20px;padding:0 20px}
button{min-height:44px;min-width:104px;border:0;border-radius:0;padding:0 20px;background:var(--ink);color:var(--paper);font:600 16px system-ui,sans-serif;cursor:pointer}
input{width:min(420px,50vw);height:44px;margin:0;accent-color:var(--ink)}:focus-visible{outline:3px solid var(--ink);outline-offset:3px}@media(max-width:560px){span{display:none}}
</style><div id="turn" role="img" tabindex="0" aria-label="${say("360° product view. Drag or use the arrow keys to rotate.")}"><img draggable="false" alt=""></div><nav><button id="play" data-pause="${say("Pause")}">${say("Play")}</button><input dir="ltr" aria-label="${say("Rotation")}" type="range" min="0" value="0"><span>${say("Drag to rotate")}</span></nav>
<script>
const frames=${JSON.stringify(images)},turn=document.querySelector("#turn"),img=document.querySelector("img"),slider=document.querySelector("input"),button=document.querySelector("button");
img.onload=()=>document.documentElement.style.setProperty("--ratio",img.naturalWidth/img.naturalHeight);
turn.style.setProperty("--first","url("+frames[0]+")");
const kept=frames.map(source=>Object.assign(new Image,{src:source}));
const playLabel=button.textContent,pauseLabel=button.dataset.pause;
let i=0,timer=0,start=null;slider.max=frames.length-1;
function go(k){i=(k%frames.length+frames.length)%frames.length;slider.value=i;slider.setAttribute("aria-valuetext",Math.round(i*360/frames.length)+"°");img.src=frames[i]}
function stop(){clearInterval(timer);timer=0;button.textContent=playLabel}
button.onclick=()=>{if(timer)stop();else{button.textContent=pauseLabel;timer=setInterval(()=>go(i+1),Math.max(60,4000/frames.length))}};
turn.onpointerdown=e=>{if(!e.isPrimary||e.button!==0||start)return;stop();turn.setPointerCapture(e.pointerId);start=[e.clientX,i,e.pointerId]};
turn.onlostpointercapture=e=>{if(start&&start[2]===e.pointerId)start=null};
turn.onpointermove=e=>{if(start&&start[2]===e.pointerId&&turn.hasPointerCapture(e.pointerId))go(start[1]+Math.round((e.clientX-start[0])*frames.length/Math.min(turn.clientWidth,900)))};
slider.oninput=()=>{stop();go(+slider.value)};
document.onkeydown=e=>{if(e.target===slider)return;if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();stop();go(i+(e.key==="ArrowRight"?1:-1))}};
go(0);
</script></html>`;
}
