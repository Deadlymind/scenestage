// The sheet of paper everything stands on: flat, then bent, then upright.
import { BufferGeometry, Float32BufferAttribute, Group, type Material, Mesh, MeshBasicMaterial } from "three";
import { roll } from "../light";

const { wide, high, front } = roll;

function strip(points: readonly (readonly [y: number, z: number, ny: number, nz: number])[]): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  points.forEach(([y, z, ny, nz], at) => {
    for (const x of [-wide, wide]) {
      position.push(x, y, z);
      normal.push(0, ny, nz);
    }
    if (at) {
      const a = at * 2 - 2;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  });
  const made = new BufferGeometry();
  made.setAttribute("position", new Float32BufferAttribute(position, 3));
  made.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  made.setIndex(index);
  return made;
}

/** `radius` is how gently the paper bends. */
export function sheetOfPaper(radius = 5): { group: Group; floor: Mesh; lay: (start: number, material: Material, upright: boolean) => void } {
  const group = new Group();
  const blank = new MeshBasicMaterial();
  const floor = new Mesh<BufferGeometry, Material>(
    strip([
      [0, front, 1, 0],
      [0, 0, 1, 0],
    ]),
    blank,
  );
  const steps = 28;
  const bend = Array.from({ length: steps + 1 }, (_, step) => {
    const angle = ((step / steps) * Math.PI) / 2;
    return [radius - radius * Math.cos(angle), -radius * Math.sin(angle), Math.cos(angle), Math.sin(angle)] as const;
  });
  const back = new Mesh<BufferGeometry, Material>(strip([...bend, [high, -radius, 0, 1]]), blank);
  for (const part of [floor, back]) {
    part.receiveShadow = true;
    // Drawn last, because the products hide much of it.
    part.renderOrder = 10;
    part.frustumCulled = false;
    group.add(part);
  }
  return {
    group,
    floor,
    lay(start, material, upright) {
      group.position.z = start;
      floor.material = material;
      back.material = material;
      back.visible = upright;
    },
  };
}
