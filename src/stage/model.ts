// Opens GLB files. Loaded only when somebody has one.
import { Box3, InstancedMesh, Light, LoadingManager, type Material, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { StageError } from "./errors";
import { checkGLB } from "./glb";
import { release } from "./release";

export type Model = {
  /** A copy that can stand on the set. Its shapes and pictures are shared with the other copies. */
  copy: () => Object3D;
  triangles: number;
  /** Width, height and depth, the longest being 1. */
  shape: readonly [number, number, number];
  dispose: () => void;
};

/** A model without any material counts as rough metal, which hardly anybody wants. It gets the look of clay. */
function clay(material: Material | Material[]): void {
  if (!(material instanceof MeshStandardMaterial)) return;
  const { name, color, metalness, roughness, map, metalnessMap } = material;
  if (!name && !map && !metalnessMap && metalness === 1 && roughness === 1 && color.getHex() === 0xffffff) Object.assign(material, { metalness: 0, roughness: 0.62 });
}

export async function openModel(blob: Blob): Promise<Model> {
  const bytes = await blob.arrayBuffer();
  checkGLB(bytes);
  const manager = new LoadingManager();
  manager.setURLModifier((url) => {
    if (!url.startsWith("blob:") && !url.startsWith("data:")) throw new StageError("External files are disabled. Export a GLB with embedded textures.");
    return url;
  });
  let broken = false;
  manager.onError = () => {
    broken = true;
  };
  const opened = await new GLTFLoader(manager).parseAsync(bytes, "").catch((error: unknown) => {
    if (error instanceof StageError) throw error;
    throw new StageError("Could not read this model. Check that it is an uncompressed GLB with embedded textures.");
  });
  const { scene } = opened;
  const giveUp = (message: string): never => {
    for (const each of opened.scenes) release(each);
    throw new StageError(message);
  };
  if (broken) giveUp("A texture could not be decoded. Try embedding PNG or JPEG images.");

  let triangles = 0;
  const lights: Object3D[] = [];
  scene.traverse((item) => {
    if (item instanceof Light) lights.push(item);
    if (!(item instanceof Mesh)) return;
    item.castShadow = true;
    item.receiveShadow = true;
    clay(item.material);
    const corners = item.geometry.index?.count ?? item.geometry.getAttribute("position").count;
    triangles += (item instanceof InstancedMesh ? item.count : 1) * Math.ceil(corners / 3);
  });
  // The lamps of the studio do the lighting.
  for (const light of lights) light.removeFromParent();
  if (!triangles || triangles > 2_000_000) giveUp("Choose a GLB with visible meshes and at most 2 million triangles.");

  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene, true);
  const size = box.getSize(new Vector3());
  const longest = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(longest) || longest <= 1e-8) giveUp("This model has no visible geometry.");
  const middle = box.getCenter(new Vector3());
  // Standing on the ground, in the middle, with a longest side of 1.
  scene.position.sub(new Vector3(middle.x, box.min.y, middle.z));
  const share = (side: number) => Math.max(0.001, side / longest);
  return {
    copy() {
      const copy = clone(scene);
      copy.scale.multiplyScalar(1 / longest);
      copy.position.multiplyScalar(1 / longest);
      return copy;
    },
    triangles,
    shape: [share(size.x), share(size.y), share(size.z)],
    dispose() {
      for (const each of opened.scenes) release(each);
    },
  };
}
