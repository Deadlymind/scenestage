import { it, expect } from "vitest";
import {
  dimensions,
  checkGLB,
  showcase,
  orbitDistance,
  formats,
  filename,
} from "./scene";
it("matches the selected long edge", () => {
  expect(dimensions("16:9", 1920)).toEqual({ w: 1920, h: 1080 });
  expect(dimensions("4:5", 1200)).toEqual({ w: 960, h: 1200 });
});
it("rejects invalid and external assets", () => {
  expect(() => checkGLB(new ArrayBuffer(7))).toThrow();
  const json = new TextEncoder().encode(
    JSON.stringify({
      meshes: [{}],
      images: [{ uri: "https://example.com/test.png" }],
    }),
  );
  const data = new ArrayBuffer(20 + json.length),
    v = new DataView(data);
  [0x46546c67, 2, data.byteLength, json.length, 0x4e4f534a].forEach(
    (value, i) => v.setUint32(i * 4, value, true),
  );
  new Uint8Array(data, 20).set(json);
  expect(() => checkGLB(data)).toThrow(/External/);
});
it("embeds only local frame data", () => {
  expect(() => showcase(["</script>"])).toThrow();
  expect(showcase(["data:image/webp;base64,bG9jYWw="])).toContain(
    "Drag to rotate",
  );
});

it("keeps every angle of a normalized cube within the shorter frame edge", () => {
  const radius = Math.sqrt(3);
  for (const ratio of Object.values(formats)) {
    const distance = orbitDistance(radius, ratio);
    const fraction =
      Math.tan(Math.asin(radius / distance)) /
      (Math.tan(Math.PI / 12) * Math.min(1, ratio));
    expect(fraction).toBeCloseTo(0.88);
  }
});

it("names downloads after the model and strips path characters", () => {
  expect(filename("../製品 01.GLB", "800x800.png")).toBe("製品-01-800x800.png");
  expect(filename("*.glb", "turntable.html")).toBe("product-turntable.html");
});

function model(changes: object = {}) {
  const json = new TextEncoder().encode(
    JSON.stringify({
      asset: { version: "2.0" },
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [
        { count: 3, type: "VEC3", componentType: 5126, bufferView: 0 },
      ],
      buffers: [{ byteLength: 36 }],
      bufferViews: [{ buffer: 0, byteLength: 36 }],
      ...changes,
    }),
  );
  const length = 4 * Math.ceil(json.length / 4);
  const bytes = new ArrayBuffer(28 + length + 36);
  const view = new DataView(bytes);
  [0x46546c67, 2, bytes.byteLength, length, 0x4e4f534a].forEach((word, i) =>
    view.setUint32(i * 4, word, true),
  );
  new Uint8Array(bytes, 20, length).fill(32).set(json);
  view.setUint32(20 + length, 36, true);
  view.setUint32(24 + length, 0x004e4942, true);
  new Float32Array(bytes, 28 + length).set([-1, -1, 0, 1, -1, 0, 0, 1, 0]);
  return bytes;
}

it("preflights a GLB and rejects corrupt chunks and cyclic nodes", () => {
  const bytes = model();
  expect(() => checkGLB(bytes)).not.toThrow();
  new DataView(bytes).setUint32(bytes.byteLength - 44, 256, true);
  expect(() => checkGLB(bytes)).toThrow(/chunk/);
  expect(() =>
    checkGLB(model({ nodes: [{ mesh: 0, children: [0] }] })),
  ).toThrow(/hierarchy/);
  expect(() =>
    checkGLB(model({ extensionsUsed: ["KHR_draco_mesh_compression"] })),
  ).toThrow(/Draco/);
  expect(() =>
    checkGLB(model({ accessors: [{ count: 4, type: "VEC3" }] })),
  ).toThrow(/triangle/);
});

it("budgets duplicate geometry and sparse arrays before rendering", () => {
  const accessors = [{ count: 3_000_003, type: "VEC3" }];
  expect(() =>
    checkGLB(
      model({
        nodes: [{ mesh: 0, children: [1] }, { mesh: 0 }],
        accessors,
      }),
    ),
  ).toThrow(/2 million/);
  expect(() =>
    checkGLB(
      model({
        scenes: [{ nodes: [0] }, { nodes: [0] }],
        accessors,
      }),
    ),
  ).not.toThrow();
  expect(() =>
    checkGLB(
      model({
        accessors: [{ count: 4_000_000, type: "MAT4" }],
      }),
    ),
  ).toThrow(/smaller/);
});
