// Whether this device draws in 3D with a graphics chip. Without one, a program
// does its work: every picture takes seconds and keeps the whole device busy.
const programs = /swiftshader|llvmpipe|softpipe|basic render|software/i;
let known: boolean | undefined;

function look(): boolean {
  // Browsers refuse this one when the drawing would be done by a program.
  const context = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!context) return false;
  let name = String(context.getParameter(context.RENDERER));
  // Chrome and Safari give the real name only on request.
  const more = /webkit/i.test(name) && context.getExtension("WEBGL_debug_renderer_info");
  if (more) name = String(context.getParameter(more.UNMASKED_RENDERER_WEBGL));
  // The page has one drawing board, and this is not it.
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return !programs.test(name);
}

export function hasChip(): boolean {
  known ??= look();
  return known;
}
