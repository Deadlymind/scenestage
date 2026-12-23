// The set in three dimensions, and the camera that takes many quick pictures
// of it and averages them. One stage draws every picture of the site.
import {
  AddEquation,
  CustomBlending,
  DirectionalLight,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  NoToneMapping,
  OneFactor,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SpotLight,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { StageError } from "./errors";
import type { Files } from "./files";
import { type Bounds, closest, type Place, plus, type Vec, type View, view, within } from "./framing";
import { Heads } from "./heads";
import type { Fonts } from "./label";
import { aim, balance, type Beam, beam, linear, type Rgb, room, type Room, seen } from "./light";
import { type PaperLook, paper, paperLook, setRgb, type Shared, shared } from "./materials";
import { boundsOf } from "./measure";
import { Props } from "./props";
import { disc, type Moves, moves } from "./sampling";
import type { StageSet } from "./set";
import { sheetOfPaper } from "./shapes/sweep";
import { columns } from "./studio.glsl";

/** One picture to be taken. */
export type Shot = {
  set: StageSet;
  /** Size of the picture in pixels. */
  width: number;
  height: number;
  /** Where the photo lies in the picture, and its shape. All of it when left out. */
  place?: Place;
  aspect?: number;
  /** Show the lamps too. */
  heads?: boolean;
};

const whole: Place = { x: 0, y: 0, width: 1, height: 1 };
/** What the camera sees begins here at the latest, and ends here. */
const nearest = 0.12;
const far = 600;
/** How far the light from above stands away. */
const skyAt = 20;
/** Its shadow map reaches out this much further than the products, because soft shadows do too. */
const skyRoom = 1.3;
/** Light may creep this far behind an edge, 1.2 millimetres, so that a surface does not shade itself. */
const creep = 0.012;
const pi = Math.PI;

const plain = "void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }";
const addUp = /* glsl */ `
uniform sampler2D uPicture;
uniform float uTaken;
void main() {
  vec4 c = texelFetch(uPicture, ivec2(gl_FragCoord.xy), 0);
  if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0);
  c = clamp(c, -60.0, 400.0);
  // Half floats have few digits. Without this noise in the last one, adding up would leave bands in soft shades.
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uTaken, vec2(0.06711056, 0.00583715)))) - 0.5;
  gl_FragColor = c + noise * exp2(floor(log2(abs(c) * (uTaken + 1.0) + 1e-6)) - 10.0);
}`;
const develop = /* glsl */ `
uniform sampler2D uSum;
uniform float uCount;
uniform vec3 uGain;
uniform float uHeight;
uniform int uBack; // 0: the set fills the picture, 1: nothing behind it, 2: two colours, 3: a picture
uniform vec4 uPhoto;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec2 uWay;
uniform sampler2D uPicture;
uniform vec4 uPictureAt;

vec3 toLight(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// Film: true colours up to a bright grey, then a soft shoulder. Very strong light turns pale.
vec3 tone(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  c = mix(c, vec3(peak), 1.0 - exp(-max(peak - 1.0, 0.0) * 0.35));
  return mix(c, 0.76 + 0.24 * (1.0 - exp(-(c - 0.76) / 0.24)), step(0.76, c));
}
void main() {
  vec4 sum = texelFetch(uSum, ivec2(gl_FragCoord.xy), 0) / uCount;
  float cover = clamp(sum.a, 0.0, 1.0);
  vec3 light = max(sum.rgb, 0.0) / max(cover, 0.001);
  vec3 c = tone(light * uGain);
  float noise = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  if (uBack == 0) {
    gl_FragColor = vec4(toScreen(c) + noise, 1.0);
    return;
  }
  if (uBack == 1) {
    // Shadows were measured in light, but will be laid over other pictures in screen values.
    float solid = smoothstep(0.0, 0.02, max(light.r, max(light.g, light.b)));
    float alpha = mix(1.0 - pow(1.0 - cover, 0.4545), cover, solid);
    gl_FragColor = vec4(toScreen(c) * alpha, alpha);
    return;
  }
  vec2 at = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) - uPhoto.xy - 0.5 * uPhoto.zw;
  vec3 back;
  if (uBack == 2) {
    float reach = abs(uPhoto.z * uWay.x) + abs(uPhoto.w * uWay.y);
    back = toLight(mix(uTop, uBottom, clamp(dot(at, uWay) / reach + 0.5, 0.0, 1.0)));
  } else {
    back = texture2D(uPicture, (at - uPictureAt.xy) / uPictureAt.zw + 0.5).rgb;
  }
  gl_FragColor = vec4(toScreen(mix(back, c, cover)) + noise, 1.0);
}`;

type Now = {
  shot: Shot;
  view: View;
  /** Where depth begins. Further away means finer steps, and only then a print stays on top of its mug when the camera stands far off. */
  near: number;
  bounds: Bounds;
  room: Room;
  beams: Beam[];
  gain: Rgb;
  /** Radius of everything that throws a shadow. */
  reach: number;
  /** Brightness of the sky on the table. */
  usual: number;
};

const target = (soft: boolean, depth: boolean) =>
  new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: soft ? LinearFilter : NearestFilter, magFilter: soft ? LinearFilter : NearestFilter, depthBuffer: depth, generateMipmaps: false });
const grey = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** The first pictures while something moves: light from the camera's side looks right even alone. */
const early: readonly Vec[] = [
  [0.28, 0.72, 0.64],
  [-0.62, 0.66, 0.42],
  [0.72, 0.62, -0.31],
  [-0.3, 0.8, -0.52],
];

export class Stage {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera();
  private readonly mirrorCamera = new PerspectiveCamera();
  private readonly shared: Shared = shared();
  private readonly props: Props;
  private readonly heads: Heads;
  private readonly lamps: SpotLight[] = [];
  private readonly sky = new DirectionalLight("#FFFFFF", 1);
  private readonly skyLook = { value: new Vector4(0, 1, 0, 0) };
  private readonly look: PaperLook = paperLook();
  private readonly sweep: ReturnType<typeof sheetOfPaper>;
  private readonly papers = new Map<string, ReturnType<typeof paper>>();
  private readonly sample = target(false, true);
  private readonly mirror = target(true, true);
  private readonly sum = target(false, false);
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly sheet = new Mesh(new PlaneGeometry(2, 2));
  private readonly adding = new ShaderMaterial({ vertexShader: plain, fragmentShader: addUp, uniforms: { uPicture: { value: null }, uTaken: { value: 0 } }, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor, depthTest: false, depthWrite: false });
  private readonly developing = new ShaderMaterial({
    vertexShader: plain,
    fragmentShader: develop,
    uniforms: {
      uSum: { value: null },
      uCount: { value: 1 },
      uGain: { value: new Vector3(1, 1, 1) },
      uHeight: { value: 1 },
      uBack: { value: 0 },
      uPhoto: { value: new Vector4(0, 0, 1, 1) },
      uTop: { value: new Vector3() },
      uBottom: { value: new Vector3() },
      uWay: { value: new Vector2(0, 1) },
      uPicture: { value: null },
      uPictureAt: { value: new Vector4(0, 0, 1, 1) },
    },
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  private backdrop: { id: string; texture: Texture } | null = null;
  private now: Now | null = null;
  private taken = 0;
  private skies: number[] = [];
  /** Side of the shadow maps in pixels. */
  private grain = 1024;
  readonly largest: number;

  constructor(private readonly files: Files) {
    this.canvas = document.createElement("canvas");
    const context = this.canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!context) throw new StageError("WebGL 2 is unavailable. Turn on hardware acceleration in your browser.");
    this.renderer = new WebGLRenderer({ canvas: this.canvas, context, alpha: true, antialias: false });
    if (!context.getExtension("EXT_color_buffer_float") && !context.getExtension("EXT_color_buffer_half_float")) throw new StageError("WebGL 2 is unavailable. Turn on hardware acceleration in your browser.");
    this.largest = Math.min(this.renderer.capabilities.maxTextureSize, context.getParameter(context.MAX_RENDERBUFFER_SIZE) as number);
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.props = new Props(this.shared, files);
    this.heads = new Heads(this.shared);
    this.sweep = sheetOfPaper();
    this.scene.matrixWorldAutoUpdate = true;
    this.scene.add(this.props.table, this.heads.group, this.sweep.group, this.sky, this.sky.target);
    this.sky.castShadow = true;
    this.sky.shadow.mapSize.set(this.grain, this.grain);
    this.sky.shadow.normalBias = 0.015;
    for (const camera of [this.camera, this.mirrorCamera]) {
      camera.matrixAutoUpdate = false;
      camera.matrixWorldAutoUpdate = false;
    }
    this.sheet.frustumCulled = false;
  }

  get lost(): boolean {
    return this.renderer.getContext().isContextLost();
  }
  get count(): number {
    return this.taken;
  }

  private lampsFor(count: number): void {
    while (this.lamps.length > count) {
      const lamp = this.lamps.pop();
      if (!lamp) break;
      this.scene.remove(lamp, lamp.target);
      lamp.dispose();
    }
    while (this.lamps.length < count) {
      const lamp = new SpotLight("#FFFFFF", 0, 0, 1, 1, 2);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(this.grain, this.grain);
      lamp.shadow.normalBias = 0.015;
      this.lamps.push(lamp);
      this.scene.add(lamp, lamp.target);
    }
    this.shared.lamps = Math.max(1, count);
  }

  /** Smaller shadow maps are quicker to draw, which is what counts on a slow device while something moves. */
  shadows(grain: 512 | 1024): void {
    if (grain === this.grain) return;
    this.grain = grain;
    for (const { shadow } of [this.sky, ...this.lamps]) {
      shadow.mapSize.set(grain, grain);
      shadow.map?.dispose();
      shadow.map = null;
    }
  }

  private room(width: number, height: number, mirrored: boolean): void {
    for (const [buffer, needed] of [
      [this.sample, true],
      [this.sum, true],
      [this.mirror, mirrored],
    ] as const) {
      if (!needed) continue;
      if (buffer.width < width || buffer.height < height) buffer.setSize(Math.max(buffer.width, width), Math.max(buffer.height, height));
      buffer.viewport.set(0, 0, width, height);
      buffer.scissor.set(0, 0, width, height);
      buffer.scissorTest = true;
    }
    const size = this.renderer.getSize(new Vector2());
    if (size.x < width || size.y < height) this.renderer.setSize(Math.max(size.x, width), Math.max(size.y, height), false);
  }

  /** Lets go of the large buffers after a large picture. */
  trim(): void {
    for (const buffer of [this.sample, this.sum, this.mirror]) buffer.setSize(1, 1);
    this.renderer.setSize(1, 1, false);
    this.now = null;
  }

  /** Sets everything up for a picture. Nothing is drawn yet. */
  load(shot: Shot, fonts: Fonts): void {
    const { set, width, height } = shot;
    const gl = this.renderer.getContext();
    if (gl.isContextLost()) throw new StageError("The 3D preview is unavailable. Reload the page to try again.");
    if (Math.max(width, height) > this.largest) throw new StageError("Choose a smaller image size.");
    const bounds = boundsOf(set);
    const gain = balance(set.camera.kelvin, set.camera.exposure);
    const place = shot.place ?? whole;
    const seenAs = within(view(set.camera, bounds, shot.aspect), place);
    const surroundings = room(set, bounds);
    const { beams } = surroundings;
    const paperThere = set.backdrop.kind === "paper";
    const polished = set.floor.kind !== "matt";

    this.lampsFor(set.lamps.length);
    this.room(width, height, polished);
    this.props.show(set, fonts, [1 / gain[0], 1 / gain[1], 1 / gain[2]], Math.max(width, height) > 2000 && !shot.place && this.largest >= 4096 ? 4096 : 2048);
    this.heads.group.visible = false;
    if (shot.heads) this.heads.show(set, bounds, gain);

    // What the shaders know about the room.
    const { uniforms } = this.shared;
    beams.forEach((lamp, index) => {
      uniforms.uLampAt.value[index].set(...lamp.at);
      uniforms.uLampX.value[index].set(...lamp.x);
      uniforms.uLampY.value[index].set(...lamp.y);
      uniforms.uLampFace.value[index].set(...lamp.face);
      uniforms.uLampSize.value[index].set(lamp.halfX, lamp.halfY, lamp.round ? 1 : 0, lamp.bright);
      uniforms.uLampBeam.value[index].set(lamp.outer, lamp.inner, lamp.power * lamp.square, 0);
      setRgb(uniforms.uLampColour.value[index], lamp.colour);
    });
    if (!beams.length) uniforms.uLampSize.value[0].set(1, 1, 0, 0);
    if (!beams.length) uniforms.uLampBeam.value[0].set(0, 1, 0, 0);
    uniforms.uFill.value.setScalar(surroundings.fill);
    setRgb(uniforms.uBehind.value, surroundings.behind);
    setRgb(uniforms.uPaper.value, surroundings.paper);
    uniforms.uSweep.value.set(surroundings.sweep.start, surroundings.sweep.wall, surroundings.sweep.radius);
    const standing = this.props.columns(set).slice(0, columns);
    standing.forEach(({ x, z, radius, height: tall, colour }, index) => {
      uniforms.uColumn.value[index].set(x, z, radius, tall);
      setRgb(uniforms.uColumnColour.value[index], colour);
    });
    uniforms.uColumns.value = standing.length;

    // The paper itself.
    const key = `${paperThere ? "" : "catch"}${polished ? "mirror" : ""}`;
    let sheet = this.papers.get(key);
    if (!sheet) {
      sheet = paper(this.shared, this.look, this.skyLook, !paperThere, polished);
      this.papers.set(key, sheet);
    }
    if (paperThere) sheet.color.set(set.backdrop.paper);
    this.sweep.lay(surroundings.sweep.start, sheet, paperThere);
    const light = paperThere ? set.backdrop.light / 100 : 0;
    this.look.uGlow.value.set(light / gain[0], light / gain[1], light / gain[2]);
    this.look.uPolish.value = set.floor.kind === "mirror" ? 1 : 0;
    this.look.uShade.value = set.floor.shadows ? 1 : 0;
    this.look.uMirror.value = polished ? this.mirror.texture : null;

    // Lamps as three.js knows them. Shadows only have to be sharp around the products.
    const middle = aim(bounds);
    const reach = Math.hypot(bounds.radius, Math.max(middle[1], bounds.height - middle[1])) * 1.06;
    this.lamps.forEach((lamp, index) => {
      const from = beams[index];
      const distance = Math.sqrt(from.square);
      lamp.color.setRGB(...from.colour);
      lamp.intensity = from.power * from.square * pi;
      lamp.angle = Math.min(Math.acos(from.outer), pi / 2 - 0.01);
      lamp.penumbra = 1 - Math.acos(from.inner) / Math.acos(from.outer);
      lamp.target.position.set(...middle);
      lamp.shadow.focus = Math.min(1, Math.asin(Math.min(0.99, reach / distance)) / lamp.angle);
      // The closer the range fits the products, the closer their shadows begin at their feet.
      const { camera: seer } = lamp.shadow;
      seer.near = Math.max(0.2, distance - reach - 0.1);
      seer.far = distance + 24;
      seer.updateProjectionMatrix();
      lamp.shadow.bias = (-creep * seer.near * seer.far) / ((seer.far - seer.near) * from.square);
      lamp.shadow.intensity = set.floor.shadows ? 1 : 0;
      lamp.shadow.autoUpdate = from.power > 0 && set.floor.shadows;
    });
    const { camera } = this.sky.shadow;
    const open = reach * skyRoom;
    Object.assign(camera, { left: -open, right: open, top: open, bottom: -open, near: Math.max(0.1, skyAt - reach - 0.1), far: skyAt * 2 });
    camera.updateProjectionMatrix();
    this.sky.shadow.bias = -creep / (camera.far - camera.near);
    this.sky.target.position.set(...middle);
    this.sky.shadow.autoUpdate = set.floor.shadows;

    let usual = 0;
    const steps = 16;
    for (let up = 0; up < steps; up++)
      for (let turn = 0; turn < steps; turn++) {
        const y = (up + 0.5) / steps;
        const r = Math.sqrt(1 - y * y);
        const angle = ((turn + 0.5) / steps) * pi * 2;
        usual += (grey(seen(surroundings, [r * Math.sin(angle), y, r * Math.cos(angle)])) * 2 * y) / (steps * steps);
      }

    // The lamps may hang right in front of the camera.
    const near = shot.heads ? nearest : Math.max(nearest, closest(seenAs, bounds, surroundings.sweep.start) * 0.8);
    this.now = { shot, view: seenAs, near, bounds, room: surroundings, beams, gain, reach, usual };
    this.behind(shot);
    this.taken = 0;
    this.skies = [];
  }

  private behind(shot: Shot): void {
    const { set, width, height } = shot;
    const { backdrop } = set;
    const place = shot.place ?? whole;
    const { uniforms } = this.developing;
    const [w, h] = [place.width * width, place.height * height];
    uniforms.uPhoto.value.set(place.x * width, place.y * height, w, h);
    uniforms.uHeight.value = height;
    const picture = backdrop.kind === "picture" ? this.files.picture(backdrop.picture) : null;
    uniforms.uBack.value = backdrop.kind === "paper" ? 0 : backdrop.kind === "none" ? 1 : picture ? 3 : 2;
    const colour = (hex: string): Vec => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255) as unknown as Vec;
    uniforms.uTop.value.set(...colour(backdrop.top));
    uniforms.uBottom.value.set(...colour(backdrop.bottom));
    const angle = (backdrop.angle * pi) / 180;
    uniforms.uWay.value.set(Math.sin(angle), Math.cos(angle));
    if (!picture) return;
    if (this.backdrop?.id !== backdrop.picture) {
      this.backdrop?.texture.dispose();
      const texture = new Texture(picture);
      texture.colorSpace = SRGBColorSpace;
      texture.flipY = false;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      this.backdrop = { id: backdrop.picture ?? "", texture };
    }
    const scale = Math.max(w / picture.width, h / picture.height) * (backdrop.size / 100);
    const [dw, dh] = [picture.width * scale, picture.height * scale];
    uniforms.uPicture.value = this.backdrop.texture;
    uniforms.uPictureAt.value.set(((backdrop.x / 100) * (dw - w)) / 2, ((backdrop.y / 100) * (dh - h)) / 2, dw, dh);
  }

  /** What the shaders of the current picture depend on. A new one has to be translated first. */
  get signature(): string {
    const set = this.now?.shot.set;
    if (!set) return "";
    const stuffs = [...new Set(set.products.map(({ kind, finish, file }) => `${file ?? kind}-${finish}`))].sort();
    return [this.lamps.length, set.floor.kind !== "matt", set.backdrop.kind === "paper", Boolean(this.now?.shot.heads), ...stuffs].join(" ");
  }

  /** Translates the shaders for the current picture without stopping the page. */
  async warm(): Promise<void> {
    this.renderer.setRenderTarget(this.sample);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }

  private point(camera: PerspectiveCamera, of: View, eye: Vec, right: Vec, up: Vec, back: Vec, ox: number, oy: number): void {
    const { near } = this.now as Now;
    camera.matrixWorld.set(right[0], up[0], back[0], eye[0], right[1], up[1], back[1], eye[1], right[2], up[2], back[2], eye[2], 0, 0, 0, 1);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.projectionMatrix.set(of.sx, 0, -ox, 0, 0, of.sy, -oy, 0, 0, 0, -(far + near) / (far - near), (-2 * far * near) / (far - near), 0, 0, -1, 0);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  private aimLights({ lamps, sky }: Moves, index: number, total: number): void {
    const now = this.now as Now;
    const middle = aim(now.bounds);
    // With few pictures each shadow has to be softer, so that the steps between them do not show.
    const texels = this.grain / (2 * now.reach);
    const share = this.grain / 1024;
    this.lamps.forEach((lamp, at) => {
      const from = now.beams[at];
      const [u, v] = from.round ? disc([(lamps[at][0] + 1) / 2, (lamps[at][1] + 1) / 2]) : lamps[at];
      lamp.position.set(...plus(plus(from.at, from.x, u * from.halfX), from.y, v * from.halfY));
      const soft = ((2 * from.halfX) / Math.sqrt(from.square)) * texels;
      lamp.shadow.radius = Math.min(18 * share, Math.max(1.4, soft / (2 * Math.sqrt(total))));
    });
    const few = total <= early.length;
    const way = few ? early[index] : sky;
    const colour = seen(now.room, way);
    // A handful of directions can be brighter or darker than the whole sky. Even that out.
    let even = 1;
    if (total <= 12) {
      if (this.skies.length !== total)
        this.skies = Array.from({ length: total }, (_, each) => {
          const one = few ? early[each] : moves(each, 0).sky;
          return grey(seen(now.room, one)) * 2 * one[1];
        });
      even = (now.usual * total) / Math.max(0.001, this.skies.reduce((sum, one) => sum + one, 0));
    }
    this.sky.position.set(...plus(middle, way, skyAt));
    this.sky.color.setRGB(colour[0], colour[1], colour[2]);
    this.sky.intensity = 2 * pi * even;
    const { floor } = now.shot.set;
    this.sky.shadow.intensity = floor.shadows ? Math.min(1, 0.45 + total / 16) : 0;
    // This is the softness at the foot of a product. It grows from there, see materials.ts.
    this.sky.shadow.radius = Math.max(1.4, (Math.min(0.05, 0.2 / Math.sqrt(total)) * texels) / skyRoom);
    this.skyLook.value.set(way[0], way[1], way[2], grey(colour) * 2 * even);
  }

  /** Takes one of `total` quick pictures and adds it to the others. */
  expose(total: number): void {
    const { now, renderer } = this;
    if (!now) return;
    const { shot, view: from } = now;
    const { width, height, set } = shot;
    const index = this.taken;
    const step = moves(index, this.lamps.length);
    this.aimLights(step, index, total);
    this.look.uTaken.value = index;

    const lx = step.lens[0] * from.aperture;
    const ly = step.lens[1] * from.aperture;
    const eye = plus(plus(from.eye, from.right, lx), from.up, ly);
    const ox = from.ox + (from.sx * lx) / from.focus + (2 * step.pixel[0]) / width;
    const oy = from.oy + (from.sy * ly) / from.focus + (2 * step.pixel[1]) / height;
    this.point(this.camera, from, eye, from.right, from.up, from.back, ox, oy);

    renderer.shadowMap.autoUpdate = true;
    if (set.floor.kind !== "matt") {
      // The world below the floor, as seen from there: the same picture from the other side.
      const flip = ([x, y, z]: Vec): Vec => [x, -y, z];
      const other = ([x, y, z]: Vec): Vec => [-x, y, -z];
      const right = other(from.right);
      const up = flip(from.up);
      const blur = set.floor.kind === "glossy" ? 0.022 * from.distance : 0;
      const under = plus(plus(flip(eye), right, step.gloss[0] * blur), up, step.gloss[1] * blur);
      this.point(this.mirrorCamera, from, under, right, up, flip(from.back), -ox, oy);
      const { mirror } = this;
      const [sx, sy] = [(0.5 * width) / mirror.width, (0.5 * height) / mirror.height];
      this.look.uMirrorAt.value.set(sx, 0, 0, sx, 0, sy, 0, sy, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(this.mirrorCamera.projectionMatrix).multiply(this.mirrorCamera.matrixWorldInverse);
      this.sweep.floor.visible = false;
      this.look.uMirror.value = null;
      renderer.setRenderTarget(mirror);
      renderer.clear();
      renderer.render(this.scene, this.mirrorCamera);
      this.look.uMirror.value = mirror.texture;
      this.sweep.floor.visible = true;
      renderer.shadowMap.autoUpdate = false;
    }
    renderer.setRenderTarget(this.sample);
    renderer.clear();
    this.heads.group.visible = Boolean(shot.heads);
    renderer.render(this.scene, this.camera);
    this.heads.group.visible = false;

    renderer.setRenderTarget(this.sum);
    if (index === 0) renderer.clear();
    this.adding.uniforms.uPicture.value = this.sample.texture;
    this.adding.uniforms.uTaken.value = index;
    this.sheet.material = this.adding;
    renderer.shadowMap.autoUpdate = false;
    renderer.render(this.sheet, this.flat);
    renderer.setRenderTarget(null);
    this.taken++;
  }

  /** Writes the average of all pictures so far onto a canvas. */
  develop(pen: CanvasRenderingContext2D, x = 0, y = 0, w = pen.canvas.width, h = pen.canvas.height): void {
    const { now, renderer } = this;
    if (!now || !this.taken) return;
    const { width, height } = now.shot;
    const { uniforms } = this.developing;
    uniforms.uSum.value = this.sum.texture;
    uniforms.uCount.value = this.taken;
    uniforms.uGain.value.set(...now.gain);
    this.sheet.material = this.developing;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, width, height);
    renderer.setScissor(0, 0, width, height);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(this.sheet, this.flat);
    pen.imageSmoothingQuality = "high";
    if (uniforms.uBack.value === 1) pen.clearRect(x, y, w, h);
    // The lower left corner of the drawing buffer holds the picture.
    pen.drawImage(this.canvas, 0, this.canvas.height - height, width, height, x, y, w, h);
  }

  /** Says, whenever it is asked, whether the graphics card has done everything up to now. */
  finished(): () => boolean {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!fence) return () => true;
    let done = false;
    return () => {
      if (done || gl.isContextLost()) return true;
      const status = gl.clientWaitSync(fence, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) return false;
      gl.deleteSync(fence);
      done = true;
      return true;
    };
  }
}


