import { expect, it } from "vitest";
import { checkGLB } from "./glb";

/** The smallest complete GLB: one triangle, with changes to its definition. */
function model(changes: object = {}): ArrayBuffer {
  const json = new TextEncoder().encode(
    JSON.stringify({
      asset: { version: "2.0" },
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ count: 3, type: "VEC3", componentType: 5126, bufferView: 0 }],
      buffers: [{ byteLength: 36 }],
      bufferViews: [{ buffer: 0, byteLength: 36 }],
      ...changes,
    }),
  );
  const length = 4 * Math.ceil(json.length / 4);
  const bytes = new ArrayBuffer(28 + length + 36);
  const view = new DataView(bytes);
  [0x46546c67, 2, bytes.byteLength, length, 0x4e4f534a].forEach((word, index) => {
    view.setUint32(index * 4, word, true);
  });
  new Uint8Array(bytes, 20, length).fill(32).set(json);
  view.setUint32(20 + length, 36, true);
  view.setUint32(24 + length, 0x004e4942, true);
  new Float32Array(bytes, 28 + length).set([-1, -1, 0, 1, -1, 0, 0, 1, 0]);
  return bytes;
}

it("counts the triangles of a sound file", () => {
  expect(checkGLB(model())).toBe(1);
});

it("rejects what is not a GLB, and files that need other files", () => {
  expect(() => checkGLB(new ArrayBuffer(7))).toThrow(/binary glTF/);
  expect(() => checkGLB(new ArrayBuffer(64))).toThrow(/binary glTF/);
  expect(() => checkGLB(model({ images: [{ uri: "https://example.com/test.png" }] }))).toThrow(/External/);
});

it("notices a file that was cut off on its way", () => {
  const whole = model();
  for (const length of [30, whole.byteLength - 36, whole.byteLength - 1]) expect(() => checkGLB(whole.slice(0, length))).toThrow(/not complete/);
  // One with something behind its end is no GLB either, but not because anything is missing.
  const longer = new Uint8Array(whole.byteLength + 4);
  longer.set(new Uint8Array(whole));
  expect(() => checkGLB(longer.buffer)).toThrow(/binary glTF/);
});

it("says what to do when the definition makes no sense", () => {
  for (const changes of [{ meshes: [null] }, { meshes: [{ primitives: 5 }] }, { nodes: [{ mesh: 0, children: 1 }] }, { scenes: [null] }, { images: [null] }]) expect(() => checkGLB(model(changes))).toThrow(/Export the model again/);
});

it("finds damaged chunks, circles in the scene and compressed models", () => {
  const bytes = model();
  new DataView(bytes).setUint32(bytes.byteLength - 44, 256, true);
  expect(() => checkGLB(bytes)).toThrow(/chunk/);
  expect(() => checkGLB(model({ nodes: [{ mesh: 0, children: [0] }] }))).toThrow(/hierarchy/);
  expect(() => checkGLB(model({ extensionsUsed: ["KHR_draco_mesh_compression"] }))).toThrow(/Draco/);
  expect(() => checkGLB(model({ accessors: [{ count: 4, type: "VEC3" }] }))).toThrow(/triangle/);
});

it("adds up repeated geometry before anything is drawn", () => {
  const accessors = [{ count: 3_000_003, type: "VEC3" }];
  expect(() => checkGLB(model({ nodes: [{ mesh: 0, children: [1] }, { mesh: 0 }], accessors }))).toThrow(/2 million/);
  expect(() => checkGLB(model({ scenes: [{ nodes: [0] }, { nodes: [0] }], accessors }))).not.toThrow();
  expect(() => checkGLB(model({ accessors: [{ count: 4_000_000, type: "MAT4" }] }))).toThrow(/smaller/);
});
