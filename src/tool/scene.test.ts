import { it, expect } from "vitest";
import { dimensions, checkGLB, showcase } from "./scene";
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
