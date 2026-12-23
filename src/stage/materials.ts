// Materials for the stage. Each one is an ordinary three.js material; `dress`
// swaps the reflections for the ones described in studio.glsl.ts.
import {
  Color,
  type IUniform,
  type Material,
  Matrix4,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoBlending,
  ShaderChunk,
  type Texture,
  Vector3,
  Vector4,
} from "three";
import type { Rgb } from "./light";
import type { Finish } from "./set";
import type { Stuff } from "./shapes/products";
import { columns, glass, lightMix, studio } from "./studio.glsl";

const lampsAtMost = 4;
const many = <T>(count: number, make: () => T): T[] => Array.from({ length: count }, make);

/** The values all shaders of a stage share. Changing one changes every material. */
export type Shared = {
  /** Number of lamps the shaders are written for. */
  lamps: number;
  uniforms: {
    uLampAt: IUniform<Vector3[]>;
    uLampX: IUniform<Vector3[]>;
    uLampY: IUniform<Vector3[]>;
    uLampFace: IUniform<Vector3[]>;
    uLampSize: IUniform<Vector4[]>;
    uLampBeam: IUniform<Vector4[]>;
    uLampColour: IUniform<Vector3[]>;
    uFill: IUniform<Vector3>;
    uBehind: IUniform<Vector3>;
    uPaper: IUniform<Vector3>;
    uSweep: IUniform<Vector3>;
    uColumn: IUniform<Vector4[]>;
    uColumnColour: IUniform<Vector3[]>;
    uColumns: IUniform<number>;
  };
};

export const shared = (): Shared => ({
  lamps: 1,
  uniforms: {
    uLampAt: { value: many(lampsAtMost, () => new Vector3(0, 10, 0)) },
    uLampX: { value: many(lampsAtMost, () => new Vector3(1, 0, 0)) },
    uLampY: { value: many(lampsAtMost, () => new Vector3(0, 0, 1)) },
    uLampFace: { value: many(lampsAtMost, () => new Vector3(0, -1, 0)) },
    uLampSize: { value: many(lampsAtMost, () => new Vector4(1, 1, 0, 0)) },
    uLampBeam: { value: many(lampsAtMost, () => new Vector4(0, 1, 0, 0)) },
    uLampColour: { value: many(lampsAtMost, () => new Vector3()) },
    uFill: { value: new Vector3() },
    uBehind: { value: new Vector3() },
    uPaper: { value: new Vector3() },
    uSweep: { value: new Vector3(-6, -11, 5) },
    uColumn: { value: many(columns, () => new Vector4()) },
    uColumnColour: { value: many(columns, () => new Vector3()) },
    uColumns: { value: 0 },
  },
});

type GlassLook = { uGlass: IUniform<Vector4>; uGlassTint: IUniform<Vector3>; uGlassLevel: IUniform<number> };

/**
 * Reads the pictures on a product one step finer than usual. A single exposure would
 * flicker, but they are averaged over many slightly shifted grids of pixels.
 */
const sharper = {
  "#include <map_fragment>": `#ifdef USE_MAP
  diffuseColor *= texture2D(map, vMapUv, -0.8);
#endif`,
  "#include <emissivemap_fragment>": `#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance *= texture2D(emissiveMap, vEmissiveMapUv, -0.8).rgb;
#endif`,
};

/** Gives a lit material the reflections of the studio. */
export function dress<T extends Material>(material: T, stage: Shared, look?: GlassLook): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, stage.uniforms, look);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${studio(stage.lamps)}${look ? `#define STAGE_GLASS\n${glass}` : ""}`)
      .replace("#include <lights_fragment_end>", lightMix);
    for (const [usual, finer] of Object.entries(sharper)) shader.fragmentShader = shader.fragmentShader.replace(usual, finer);
  };
  material.customProgramCacheKey = () => `stage-${stage.lamps}${look ? "-glass" : ""}`;
  return material;
}

type Surface = { colour: string; rough: number; metal?: number; coat?: number; map?: Texture | null };

function surface(stage: Shared, { colour, rough, metal = 0, coat = 0, map = null }: Surface): MeshStandardMaterial {
  const values = { color: new Color(colour), roughness: rough, metalness: metal, map };
  return dress(coat ? new MeshPhysicalMaterial({ ...values, clearcoat: coat, clearcoatRoughness: 0.03 }) : new MeshStandardMaterial(values), stage);
}

const roughness: Record<Finish, number> = { matt: 0.82, satin: 0.4, gloss: 0.5, metal: 0.27, glass: 0.05 };
const finished = (stage: Shared, finish: Finish, colour: string, map?: Texture | null) =>
  surface(stage, { colour, rough: roughness[finish], metal: finish === "metal" ? 1 : 0, coat: finish === "gloss" ? 1 : 0, map });

function clear(stage: Shared, colour: string): { material: MeshStandardMaterial; look: GlassLook } {
  const look: GlassLook = { uGlass: { value: new Vector4(0.33, 0, 0, 0.07) }, uGlassTint: { value: new Vector3() }, uGlassLevel: { value: 1 } };
  const tint = new Color(colour);
  look.uGlassTint.value.set(tint.r, tint.g, tint.b);
  return { material: dress(new MeshStandardMaterial({ color: tint, roughness: 0.05, metalness: 0 }), stage, look), look };
}

const fixed: Partial<Record<Stuff, Surface>> = {
  steel: { colour: "#D4D7D8", rough: 0.22, metal: 1 },
  black: { colour: "#0B0E10", rough: 0.07 },
  leather: { colour: "#26252A", rough: 0.52, metal: 0.1 },
  chrome: { colour: "#E0DACE", rough: 0.24, metal: 0.9 },
  ivory: { colour: "#F3EBDE", rough: 0.42 },
  lens: { colour: "#101922", rough: 0.035 },
  signal: { colour: "#D94624", rough: 0.36 },
};

/**
 * A print lies a twentieth of a millimetre above what it is printed on. For a camera far away that is hardly
 * one step of depth, and both would show through each other in stripes. So prints count as two steps closer.
 */
const onTop = <T extends Material>(material: T): T => Object.assign(material, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 });

export type Skin = { body: string; trim: string; finish: Finish; round: boolean; metalTrim: boolean; glossyTrim: boolean; ownLabel: boolean };
export type Wardrobe = { get: (stuff: Stuff) => MeshStandardMaterial; glass: GlassLook | null; dispose: () => void };

/** All materials of one product. The label's picture is set from outside. */
export function wardrobe(stage: Shared, skin: Skin, label: Texture | null, pages: Texture | null): Wardrobe {
  const made = new Map<Stuff, MeshStandardMaterial>();
  const see = skin.finish === "glass" ? clear(stage, skin.body) : null;
  const make = (stuff: Stuff): MeshStandardMaterial => {
    const known = fixed[stuff];
    if (known) return surface(stage, known);
    switch (stuff) {
      case "body":
        return see ? see.material : finished(stage, skin.finish, skin.body);
      case "trim":
        return skin.metalTrim ? surface(stage, { colour: skin.trim, rough: 0.26, metal: 1 }) : skin.glossyTrim ? finished(stage, skin.finish, skin.trim) : surface(stage, { colour: skin.trim, rough: 0.36 });
      case "label":
        // Paper on glass or plastic is duller than what it sticks to.
        return onTop(skin.ownLabel ? surface(stage, { colour: "#FFFFFF", rough: 0.6, map: label }) : finished(stage, skin.finish, "#FFFFFF", label));
      case "pages":
        return surface(stage, { colour: skin.trim, rough: 0.95, map: pages });
      case "crease": {
        const shade = new Color(skin.body).multiplyScalar(0.3);
        return surface(stage, { colour: `#${shade.getHexString()}`, rough: 0.9 });
      }
      case "glow": {
        const screen = onTop(surface(stage, { colour: "#050607", rough: 0.06 }));
        screen.emissive = new Color(1, 1, 1);
        screen.emissiveMap = label;
        return screen;
      }
      default:
        return surface(stage, { colour: skin.body, rough: 0.42 });
    }
  };
  return {
    get(stuff) {
      let material = made.get(stuff);
      if (!material) {
        material = make(stuff);
        made.set(stuff, material);
      }
      return material;
    },
    glass: see?.look ?? null,
    dispose() {
      for (const material of made.values()) material.dispose();
      see?.material.dispose();
    },
  };
}

export type PaperLook = {
  uGlow: IUniform<Vector3>;
  uMirror: IUniform<Texture | null>;
  uMirrorAt: IUniform<Matrix4>;
  uPolish: IUniform<number>;
  uShade: IUniform<number>;
  /** Number of pictures before this one. */
  uTaken: IUniform<number>;
};

/**
 * The light of the room comes from some thirty directions, one for each picture. Near a product their
 * shadows meet. Further out they would lie apart like petals, so there every single one is softer.
 */
const melting = /* glsl */ `
float stageSpread = 1.0;
{
  vec3 stageAt = transpose(mat3(viewMatrix)) * (-vViewPosition - viewMatrix[3].xyz);
  float stageRun = 4.0;
  for (int i = 0; i < STAGE_COLUMNS; i++) {
    if (i >= uColumns) break;
    stageRun = min(stageRun, max(0.0, length(uColumn[i].xy - stageAt.xz) - uColumn[i].z));
  }
  stageSpread += 10.0 * stageRun;
}
${ShaderChunk.lights_fragment_begin.replace("directionalLightShadow.shadowRadius", "directionalLightShadow.shadowRadius * stageSpread")}`;
/** The grain of soft shadows is another one in every picture, so that it averages out. */
const grain = ShaderChunk.shadowmap_pars_fragment.replace(/interleavedGradientNoise\(\s*gl_FragCoord\.xy\s*\)/g, "interleavedGradientNoise(gl_FragCoord.xy + 5.588238 * uTaken)");

const paperEnd = /* glsl */ `
{
  mat3 stageTurn = transpose(mat3(viewMatrix));
  vec3 stageAt = stageTurn * (-vViewPosition - viewMatrix[3].xyz);
  vec3 stageNormal = normalize(stageTurn * normal);
  float stageBack = stageNormal.z > 0.001 ? mix(0.5, 1.0, smoothstep(0.0, 1.0, stageNormal.z)) : 0.5 * smoothstep(uSweep.x + 7.0, uSweep.x, stageAt.z);
  outgoingLight += diffuseColor.rgb * uGlow * stageBack;
  float stageCover = 1.0;
  #ifdef STAGE_CATCH
    // Only the shadow stays: the light that is missing here, measured against the light without products.
    const vec3 eyes = vec3(0.2126, 0.7152, 0.0722);
    vec3 full3 = studioLit(stageAt, stageNormal);
    float usual = dot(full3 + uFill, eyes);
    float here = dot(outgoingLight, eyes);
    float could = dot(full3, eyes) + uSky.w * max(dot(stageNormal, uSky.xyz), 0.0);
    stageCover = (could - here) / max(usual, 0.02) * uShade * smoothstep(16.0, 8.0, length(stageAt.xz));
    outgoingLight = vec3(0.0);
  #endif
  #ifdef STAGE_MIRROR
  {
    vec4 stageSpot = uMirrorAt * vec4(stageAt, 1.0);
    vec4 stageMirror = texture2D(uMirror, stageSpot.xy / stageSpot.w);
    vec3 stageEye = normalize(stageTurn * vViewPosition);
    float grazing = pow(1.0 - clamp(dot(stageNormal, stageEye), 0.0, 1.0), 5.0);
    float give = uPolish > 0.5 ? 0.86 : 0.045 + 0.72 * grazing;
    give *= smoothstep(uSweep.x, uSweep.x + 3.0, stageAt.z);
    outgoingLight = outgoingLight * (1.0 - give) + stageMirror.rgb * give;
    #ifdef STAGE_CATCH
      stageCover = stageCover * (1.0 - give) + stageMirror.a * give;
    #endif
  }
  #endif
  gl_FragColor = vec4(outgoingLight, stageCover);
}
`;

/** The paper sweep. `catches` leaves out the paper and keeps the shadow on it; `polished` adds the mirror picture. */
export function paper(stage: Shared, look: PaperLook, sky: IUniform<Vector4>, catches: boolean, polished: boolean): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color: "#FFFFFF" });
  // Colours are already multiplied with their cover, so they go in as they are.
  material.blending = NoBlending;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, stage.uniforms, look, { uSky: sky });
    const defines = `${catches ? "#define STAGE_CATCH\n" : ""}${polished ? "#define STAGE_MIRROR\n" : ""}`;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${defines}${studio(stage.lamps)}uniform vec3 uGlow;\nuniform sampler2D uMirror;\nuniform mat4 uMirrorAt;\nuniform float uPolish;\nuniform float uShade;\nuniform float uTaken;\nuniform vec4 uSky;`)
      .replace("#include <shadowmap_pars_fragment>", grain)
      .replace("#include <lights_fragment_begin>", melting)
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${paperEnd}`);
  };
  material.customProgramCacheKey = () => `paper-${stage.lamps}${catches ? "-catch" : ""}${polished ? "-mirror" : ""}`;
  return material;
}

export const paperLook = (): PaperLook => ({ uGlow: { value: new Vector3() }, uMirror: { value: null }, uMirrorAt: { value: new Matrix4() }, uPolish: { value: 0 }, uShade: { value: 1 }, uTaken: { value: 0 } });
export const setRgb = (to: Vector3, [r, g, b]: Rgb, by = 1): Vector3 => to.set(r * by, g * by, b * by);
