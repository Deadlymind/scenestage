// Looks at an opened GLB file before three.js does: is it complete, does it
// bring everything along, and will it fit into the memory of a normal device?
import { StageError } from "./errors";

type Accessor = { count: number; type: string };
type Primitive = { indices?: number; attributes?: { POSITION?: number }; mode?: number };
type Node = { mesh?: number; children?: number[]; extensions?: { EXT_mesh_gpu_instancing?: { attributes?: Record<string, number> } } };
type Gltf = {
  asset?: { version?: string };
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: Node[];
  meshes?: { primitives: Primitive[] }[];
  accessors?: Accessor[];
  images?: { uri?: unknown }[];
  buffers?: { uri?: unknown }[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
};

const magic = 0x46546c67;
const jsonChunk = 0x4e4f534a;
const binaryChunk = 0x004e4942;
const heaviest = 60 * 1024 * 1024;
const mostTriangles = 2_000_000;

function definition(bytes: Uint8Array): Gltf {
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as Gltf;
  } catch {
    throw new StageError("Invalid GLB scene definition. Export the model again.");
  }
}

const widths = new Map([
  ["SCALAR", 1],
  ["VEC2", 2],
  ["VEC3", 3],
  ["VEC4", 4],
  ["MAT2", 4],
  ["MAT3", 9],
  ["MAT4", 16],
]);
const packed = ["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_meshopt_compression", "KHR_texture_basisu"];
const embedded = /^data:(image\/(webp|png|jpeg|avif)|application\/(octet-stream|gltf-buffer));base64,/i;

/** Throws a StageError with a sentence for the visitor, or returns the number of triangles on show. */
export function checkGLB(bytes: ArrayBuffer): number {
  try {
    return check(bytes);
  } catch (error) {
    // Something in the definition is not what the format says.
    throw error instanceof StageError ? error : new StageError("Invalid GLB scene definition. Export the model again.");
  }
}

function check(bytes: ArrayBuffer): number {
  if (bytes.byteLength > heaviest) throw new StageError("Choose a GLB file no larger than 60 MB.");
  if (bytes.byteLength < 24) throw new StageError("Choose a binary glTF 2.0 file (.glb).");
  const view = new DataView(bytes);
  if (view.getUint32(0, true) !== magic || view.getUint32(4, true) !== 2) throw new StageError("Choose a binary glTF 2.0 file (.glb).");
  if (view.getUint32(8, true) > bytes.byteLength) throw new StageError("This GLB file is not complete. Copy it or export it again.");
  if (view.getUint32(8, true) !== bytes.byteLength || view.getUint32(16, true) !== jsonChunk) throw new StageError("Choose a binary glTF 2.0 file (.glb).");
  const size = view.getUint32(12, true);
  if (size > bytes.byteLength - 20 || size > 8_000_000) throw new StageError("Invalid or unusually large scene definition.");
  const doc = definition(new Uint8Array(bytes, 20, size));
  if (!Array.isArray(doc?.meshes) || !doc.meshes.length) throw new StageError("This GLB contains no meshes.");
  for (const item of [...(doc.images ?? []), ...(doc.buffers ?? [])])
    if (item.uri !== undefined && (typeof item.uri !== "string" || !embedded.test(item.uri))) throw new StageError("External files are disabled. Export a GLB with embedded textures.");
  if (doc.extensionsUsed?.includes("KHR_draco_mesh_compression") || doc.extensionsRequired?.some((name) => packed.includes(name)))
    throw new StageError("Export your model without Draco, meshopt or KTX2 compression.");
  if ((doc.nodes?.length ?? 0) > 12_000 || (doc.images?.length ?? 0) > 150 || doc.meshes.length > 5000 || doc.accessors?.some((accessor) => accessor.count > 8_000_000))
    throw new StageError("Use a smaller GLB with fewer meshes or textures.");
  if (doc.asset?.version !== "2.0") throw new StageError("Choose a binary glTF 2.0 file (.glb).");
  if (size % 4 || (20 + size < bytes.byteLength && (28 + size > bytes.byteLength || view.getUint32(24 + size, true) !== binaryChunk || view.getUint32(20 + size, true) > bytes.byteLength - 28 - size)))
    throw new StageError("This GLB has a damaged binary chunk.");

  // Sparse accessors and repeated instances can be much larger than the file.
  let values = 0;
  for (const accessor of doc.accessors ?? []) {
    const width = widths.get(accessor.type);
    if (!width || !Number.isSafeInteger(accessor.count) || accessor.count <= 0) throw new StageError("Invalid model attribute.");
    values += width * accessor.count;
    if (values > 48_000_000) throw new StageError("Use a smaller GLB with fewer meshes or textures.");
  }
  const counts = doc.meshes.map((mesh) => {
    let triangles = 0;
    for (const primitive of mesh.primitives ?? []) {
      const mode = primitive.mode ?? 4;
      if (mode < 4) continue;
      const position = doc.accessors?.[primitive.attributes?.POSITION ?? -1];
      const corners = doc.accessors?.[primitive.indices ?? primitive.attributes?.POSITION ?? -1]?.count;
      if (position?.type !== "VEC3" || !corners || corners < 3 || (mode === 4 && corners % 3)) throw new StageError("Missing triangle geometry.");
      triangles += mode === 4 ? corners / 3 : corners - 2;
    }
    return triangles;
  });

  let triangles = 0;
  const visited = new Set<number>();
  const visit = (id: number, depth: number): void => {
    const node = doc.nodes?.[id];
    if (!node || visited.has(id) || depth > 256) throw new StageError("Invalid or excessively deep model hierarchy.");
    visited.add(id);
    if (node.mesh !== undefined) {
      const instancing = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
      const instances = instancing ? (doc.accessors?.[Object.values(instancing)[0]]?.count ?? Number.NaN) : 1;
      triangles += counts[node.mesh] * instances;
      if (!Number.isSafeInteger(triangles) || triangles > mostTriangles || instances > 100_000) throw new StageError("Choose a GLB with visible meshes and at most 2 million triangles.");
    }
    for (const child of node.children ?? []) visit(child, depth + 1);
  };
  let shown = 0;
  for (const [index, scene] of (doc.scenes ?? []).entries()) {
    triangles = 0;
    visited.clear();
    for (const id of scene.nodes ?? []) visit(id, 0);
    if (index === (doc.scene ?? 0)) shown = triangles;
  }
  if (!shown) throw new StageError("This model has no visible geometry.");
  return shown;
}
