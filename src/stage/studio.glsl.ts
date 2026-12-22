// What shiny things reflect. The room is simple enough to describe in a few
// formulas: paper below and behind, darkness on the sides, the lamps as
// bright shapes with a place and a size, and the other products as columns.
// Working it out for every point keeps reflections right when a lamp moves,
// which a pre-rendered picture of the room could not do at this price.

/** Most products whose reflection is worked out in the others. */
export const columns = 6;

export const studio = (lamps: number): string => /* glsl */ `
#define STAGE_LAMPS ${Math.max(1, lamps)}
#define STAGE_COLUMNS ${columns}
uniform vec3 uLampAt[STAGE_LAMPS];
uniform vec3 uLampX[STAGE_LAMPS];
uniform vec3 uLampY[STAGE_LAMPS];
uniform vec3 uLampFace[STAGE_LAMPS];
uniform vec4 uLampSize[STAGE_LAMPS];
uniform vec4 uLampBeam[STAGE_LAMPS];
uniform vec3 uLampColour[STAGE_LAMPS];
uniform vec3 uFill;
uniform vec3 uBehind;
uniform vec3 uPaper;
uniform vec3 uSweep;
uniform vec4 uColumn[STAGE_COLUMNS];
uniform vec3 uColumnColour[STAGE_COLUMNS];
uniform int uColumns;

// Light of all lamps on a small sheet of paper, without shadows.
vec3 studioLit(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < STAGE_LAMPS; i++) {
    vec3 to = uLampAt[i] - p;
    float square = max(dot(to, to), 0.01);
    vec3 way = to / sqrt(square);
    float edge = smoothstep(uLampBeam[i].x, uLampBeam[i].y, -dot(way, uLampFace[i]));
    sum += uLampColour[i] * uLampBeam[i].z * max(dot(n, way), 0.0) * edge / square;
  }
  return sum;
}

// The share of a blurred bar from -1 to 1 that is seen at x.
float studioBar(float x, float blur) {
  float a = (x + 1.0) / blur;
  float b = (x - 1.0) / blur;
  return 0.5 * (a / sqrt(1.0 + a * a) - b / sqrt(1.0 + b * b));
}

// The lamps as they show in a surface of this roughness.
vec3 studioLamps(vec3 p, vec3 r, float rough) {
  vec3 sum = vec3(0.0);
  float spreadOut = 0.006 + 1.1 * rough * rough;
  for (int i = 0; i < STAGE_LAMPS; i++) {
    vec3 to = uLampAt[i] - p;
    float far = length(to);
    vec3 way = to / far;
    float ahead = dot(r, way);
    float front = smoothstep(-0.02, 0.2, -dot(way, uLampFace[i]));
    if (ahead < 0.03 || front <= 0.0) continue;
    // The lamp's sides, seen from here.
    vec3 x = uLampX[i] - way * dot(uLampX[i], way);
    vec3 y = uLampY[i] - way * dot(uLampY[i], way);
    float lx = max(length(x), 0.12);
    float ly = max(length(y), 0.12);
    vec2 size2 = vec2(uLampSize[i].x * lx, uLampSize[i].y * ly);
    vec3 hit = r * (far / ahead) - to;
    vec2 at = vec2(dot(hit, x) / lx, dot(hit, y) / ly) / size2;
    vec2 blur = spreadOut * far / ahead / size2;
    float shape;
    if (uLampSize[i].z > 0.5) {
      float b = 0.5 * (blur.x + blur.y);
      float e = (length(at) - 1.0) / b;
      shape = (0.5 - 0.5 * e / sqrt(1.0 + e * e)) / (1.0 + 0.8 * b * b);
    } else {
      shape = studioBar(at.x, blur.x) * studioBar(at.y, blur.y);
    }
    // The cloth is brighter in the middle, where the bulb sits behind it.
    float hot = mix(1.0, 1.25 - 0.5 * min(dot(at, at), 1.4), 1.0 - smoothstep(0.1, 0.5, rough));
    sum += uLampColour[i] * uLampSize[i].w * shape * hot * front * smoothstep(0.03, 0.3, ahead);
  }
  return sum;
}

// Everything but the lamps: paper, darkness and the soft ceiling.
vec3 studioRoom(vec3 p, vec3 r, float rough) {
  float soft = 0.015 + 0.55 * rough;
  float above = max(p.y, 0.03);
  float down = max(-r.y, 0.04);
  vec3 onFloor = p + r * (above / down);
  onFloor.xz = clamp(onFloor.xz, vec2(-30.0), vec2(30.0));
  float floorSeen = smoothstep(soft, -soft, r.y);
  vec3 floorLight = uPaper * (studioLit(vec3(onFloor.x, 0.0, onFloor.z), vec3(0.0, 1.0, 0.0)) + uFill);
  floorLight *= smoothstep(13.0, 9.0, abs(onFloor.x)) * smoothstep(14.0, 7.0, onFloor.z);

  float toWall = (p.z - uSweep.y) / max(-r.z, 0.05);
  vec3 onWall = p + r * toWall;
  float wallSeen = smoothstep(-soft, soft, -r.z) * smoothstep(14.0 + 12.0 * rough, 10.0 - 6.0 * rough, abs(onWall.x)) * smoothstep(34.0, 14.0, onWall.y);
  // The middle of the wall is known; how the light falls off across it matters less here.
  vec3 wallLight = uBehind;

  vec3 dark = uFill * (0.05 + 0.55 * smoothstep(0.1, 1.0, r.y));
  return mix(mix(dark, wallLight, wallSeen), floorLight, floorSeen);
}

// Adds the other products, as columns standing on the table.
vec3 studioSeen(vec3 p, vec3 r, float rough) {
  vec3 light = studioRoom(p, r, rough) + studioLamps(p, r, rough);
  float flat2 = dot(r.xz, r.xz);
  for (int i = 0; i < STAGE_COLUMNS; i++) {
    if (i >= uColumns) break;
    vec2 to = uColumn[i].xy - p.xz;
    float reach = uColumn[i].z;
    // A product does not mirror itself.
    if (dot(to, to) < reach * reach * 1.15) continue;
    float along = dot(to, r.xz) / max(flat2, 0.001);
    if (along <= 0.0) continue;
    float aside = length(to - r.xz * along);
    float blur = 0.03 + rough * 0.8;
    float cover = smoothstep(reach * (1.0 + blur), reach * (1.0 - blur), aside);
    float y = p.y + r.y * max(0.0, along - reach / sqrt(max(flat2, 0.001)));
    float top = uColumn[i].w;
    cover *= smoothstep(top * (1.0 + blur), top * (1.0 - blur), y) * smoothstep(-blur * top, blur * top, y);
    if (cover <= 0.0) continue;
    vec3 n = normalize(vec3(-to.x, 0.25 * reach, -to.y));
    vec3 middle = vec3(uColumn[i].x, clamp(y, 0.0, top), uColumn[i].y) + n * reach;
    vec3 shade = uColumnColour[i] * (studioLit(middle, n) + uFill * 0.7);
    light = mix(light, shade, cover);
  }
  return light;
}

// How much of it the surface gives back (after Karis).
vec3 studioGloss(vec3 f0, float rough, float facing) {
  vec4 a = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float b = min(a.x * a.x, exp2(-9.28 * facing)) * a.x + a.y;
  vec2 c = vec2(-1.04, 1.04) * b + a.zw;
  return f0 * c.x + c.y;
}

// Light that the paper under the products throws back up.
vec3 studioBounce(vec3 p, vec3 n) {
  float below = 0.5 - 0.5 * n.y;
  // Close to the table a product stands in its own shadow.
  float open = 0.25 + 0.75 * smoothstep(0.0, 1.1, p.y);
  vec2 out2 = p.xz + n.xz * 1.2;
  return uPaper * (studioLit(vec3(out2.x, 0.0, out2.y), vec3(0.0, 1.0, 0.0)) * 0.7 + uFill * 0.8) * below * open;
}
`;

/** Goes into every material that three.js lights: own shapes and opened models alike. */
export const lightMix = /* glsl */ `
#include <lights_fragment_end>
{
  mat3 stageTurn = transpose(mat3(viewMatrix));
  vec3 stageAt = stageTurn * (-vViewPosition - viewMatrix[3].xyz);
  vec3 stageEye = stageTurn * geometryViewDir;
  vec3 stageNormal = stageTurn * geometryNormal;
  float stageFacing = clamp(dot(stageNormal, stageEye), 0.0, 1.0);
  float stageRough = clamp(material.roughness, 0.03, 1.0);
  vec3 stageMetal = mix(vec3(0.04), diffuseColor.rgb, metalnessFactor);
  // The lamps have a size, so their reflections are drawn below and not as points.
  reflectedLight.directSpecular = vec3(0.0);
  #ifdef STAGE_GLASS
    reflectedLight.directDiffuse *= uGlass.w;
    reflectedLight.indirectDiffuse += stageThrough(stageAt, stageEye, stageNormal);
  #else
    reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - metalnessFactor) * studioBounce(stageAt, stageNormal);
  #endif
  reflectedLight.indirectSpecular += studioSeen(stageAt, reflect(-stageEye, stageNormal), stageRough) * studioGloss(stageMetal, stageRough, stageFacing);
  #ifdef USE_CLEARCOAT
  {
    vec3 stageCoat = stageTurn * geometryClearcoatNormal;
    float stageCoatRough = clamp(material.clearcoatRoughness, 0.03, 1.0);
    clearcoatSpecularDirect = vec3(0.0);
    clearcoatSpecularIndirect += studioSeen(stageAt, reflect(-stageEye, stageCoat), stageCoatRough) * studioGloss(vec3(0.04), stageCoatRough, clamp(dot(stageCoat, stageEye), 0.0, 1.0));
  }
  #endif
}
`;

/**
 * A round bottle bends light like a thick lens. The ray goes in at the front,
 * through the filling and out at the back, and what it then sees is coloured
 * by the way it went.
 */
export const glass = /* glsl */ `
uniform vec4 uGlass;      // radius of the body, x and z of its middle, share of light it scatters
uniform vec3 uGlassTint;  // colour after one full crossing
uniform float uGlassLevel; // height of the filling

vec3 stageThrough(vec3 p, vec3 eye, vec3 n) {
  vec2 from = p.xz - uGlass.yz;
  float r2 = max(dot(from, from), 0.0001);
  bool filled = p.y < uGlassLevel;
  vec3 way = filled ? refract(-eye, n, 1.0 / 1.34) : -eye;
  float flat2 = max(dot(way.xz, way.xz), 0.02);
  float cross2 = max(-2.0 * dot(from, way.xz) / flat2, 0.0);
  vec3 out3 = p + way * cross2;
  vec3 leave = way;
  if (filled) {
    vec3 wall = normalize(vec3(out3.x - uGlass.y, 0.0, out3.z - uGlass.z));
    leave = refract(way, -wall, 1.34);
    if (dot(leave, leave) < 0.01) leave = reflect(way, -wall);
  }
  vec3 seen = studioRoom(out3, normalize(leave), 0.04) + studioLamps(out3, normalize(leave), 0.12) * 0.5;
  float share = cross2 * sqrt(flat2) / (2.0 * uGlass.x);
  vec3 tint = pow(max(uGlassTint, vec3(0.002)), vec3(filled ? 0.25 + 1.1 * share : 0.16 + 0.1 * share));
  // The surface of the filling shows as a thin dark line.
  float line = 1.0 - 0.45 * smoothstep(0.022, 0.0, abs(p.y - uGlassLevel));
  return seen * tint * line;
}
`;
