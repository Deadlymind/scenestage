// Gives back the memory that a part of a scene holds on the graphics card.
import { type BufferGeometry, InstancedMesh, Line, type Material, Mesh, type Object3D, Points, SkinnedMesh, Texture } from "three";

export function release(root: Object3D): void {
  const materials = new Set<Material>();
  const geometries = new Set<BufferGeometry>();
  root.traverse((item) => {
    if (!(item instanceof Mesh || item instanceof Points || item instanceof Line)) return;
    geometries.add(item.geometry);
    if (item instanceof InstancedMesh) item.dispose();
    if (item instanceof SkinnedMesh) item.skeleton?.dispose();
    for (const material of Array.isArray(item.material) ? item.material : [item.material]) materials.add(material);
  });
  const textures = new Set<Texture>();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) {
    if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) texture.image.close();
    texture.dispose();
  }
}
