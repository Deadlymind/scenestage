// The lamps as one sees them: black housing, glowing front, hanging from the
// ceiling. They are drawn closer to the products than they light from, and
// steep lamps lower, so that the whole rig fits into a picture. The side they
// hang on is always the true one.
import { BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, CircleGeometry, TorusGeometry, SRGBColorSpace, Vector2, Vector3 } from "three";
import type { Bounds } from "./framing";
import { aim, gel, headAt, type Rgb } from "./light";
import { dress, type Shared } from "./materials";
import type { Lamp, LampShape, StageSet } from "./set";

const looks: Record<LampShape, { x: number; y: number; round: boolean }> = {
  softbox: { x: 0.5, y: 0.37, round: false },
  strip: { x: 0.15, y: 0.62, round: false },
  round: { x: 0.36, y: 0.36, round: true },
  spot: { x: 0.25, y: 0.25, round: true },
};

/** Light behind cloth: brightest in the middle. */
function glowing(round: boolean): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext("2d");
  if (pen) {
    const shade = pen.createRadialGradient(64, 64, 0, 64, 64, round ? 64 : 92);
    shade.addColorStop(0, "#ffffff");
    shade.addColorStop(0.55, "#f0f0f0");
    shade.addColorStop(1, "#b9b9b9");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 128, 128);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** A box that gets narrower towards the back, open at the front. */
function hood(x: number, y: number, deep: number): BufferGeometry {
  const back = 0.34;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const at = (index: number, z: 0 | 1) => {
    const [sx, sy] = corners[index % 4];
    const scale = z ? back : 1;
    return [sx * x * scale, sy * y * scale, z ? -deep : 0];
  };
  const points: number[] = [];
  for (let side = 0; side < 4; side++) points.push(...at(side, 0), ...at(side, 1), ...at(side + 1, 1), ...at(side, 0), ...at(side + 1, 1), ...at(side + 1, 0));
  points.push(...at(0, 1), ...at(2, 1), ...at(1, 1), ...at(0, 1), ...at(3, 1), ...at(2, 1));
  const made = new BufferGeometry();
  made.setAttribute("position", new Float32BufferAttribute(points, 3));
  made.computeVertexNormals();
  return made;
}

type Head = { group: Group; front: MeshBasicMaterial; shape: LampShape };

export class Heads {
  readonly group = new Group();
  private heads: Head[] = [];
  private readonly black: MeshStandardMaterial;
  private readonly cloth = { round: glowing(true), square: glowing(false) };

  constructor(stage: Shared) {
    this.black = dress(new MeshStandardMaterial({ color: "#14191C", roughness: 0.55 }), stage);
    this.group.visible = false;
  }

  private build(shape: LampShape): Head {
    const { x, y, round } = looks[shape];
    const group = new Group();
    const head = new Group();
    head.name = "head";
    const front = new MeshBasicMaterial({ map: round ? this.cloth.round : this.cloth.square });
    const face = new Mesh(round ? new CircleGeometry(x * 0.94, 64) : new PlaneGeometry(x * 1.92, y * 1.92), front);
    face.position.z = round ? 0.015 : -0.015;
    head.add(face);
    const add = (part: BufferGeometry, z = 0) => {
      const mesh = new Mesh(part, this.black);
      mesh.position.z = z;
      head.add(mesh);
      return mesh;
    };
    if (round) {
      const drum = new LatheGeometry([new Vector2(0, -0.34), new Vector2(x * 0.6, -0.34), new Vector2(x * 0.96, -0.12), new Vector2(x, 0.03), new Vector2(x * 0.94, 0.03), new Vector2(x * 0.94, 0)], 64);
      drum.rotateX(Math.PI / 2);
      add(drum);
      add(new TorusGeometry(x * 1.02, 0.018, 10, 64), 0.02);
    } else {
      add(hood(x, y, 0.36));
      const neck = new CylinderGeometry(0.1, 0.1, 0.34, 32);
      neck.rotateX(Math.PI / 2);
      add(neck, -0.5);
    }
    // The fork it hangs in.
    const fork = add(new TorusGeometry(round ? x * 1.16 : 0.16, 0.014, 8, 40, Math.PI), round ? -0.12 : -0.5);
    fork.name = "fork";
    group.add(head);
    const pole = new Mesh(new CylinderGeometry(0.016, 0.016, 60, 12), this.black);
    pole.name = "pole";
    group.add(pole);
    for (const part of [face, pole, ...head.children]) part.castShadow = false;
    return { group, front, shape };
  }

  show(set: StageSet, bounds: Bounds, gain: Rgb): void {
    set.lamps.forEach((lamp, index) => {
      let head = this.heads[index];
      if (!head || head.shape !== lamp.shape) {
        if (head) this.remove(head);
        head = this.build(lamp.shape);
        this.heads[index] = head;
        this.group.add(head.group);
      }
      this.place(head, lamp, bounds, gain);
    });
    for (const extra of this.heads.splice(set.lamps.length)) this.remove(extra);
  }

  private place({ group, front }: Head, lamp: Lamp, bounds: Bounds, gain: Rgb): void {
    const at = new Vector3(...headAt(lamp, bounds));
    const head = group.getObjectByName("head");
    head?.position.copy(at);
    group.updateMatrixWorld(true);
    head?.lookAt(new Vector3(...aim(bounds)));
    const pole = group.getObjectByName("pole");
    pole?.position.set(at.x, at.y + 30 + looks[lamp.shape].y * 0.9, at.z);
    // As bright on the screen as it should look, whatever the camera does with colours.
    const [r, g, b] = gel(lamp.colour);
    const lit = lamp.on && lamp.power > 0 ? 1 : 0.06;
    const pale = Math.min(r, g, b) ** 0.5 * 0.5;
    front.color = new Color(((r + (1 - r) * pale) * lit) / gain[0], ((g + (1 - g) * pale) * lit) / gain[1], ((b + (1 - b) * pale) * lit) / gain[2]);
  }

  private remove({ group, front }: Head): void {
    group.removeFromParent();
    group.traverse((item) => {
      if (item instanceof Mesh) item.geometry.dispose();
    });
    front.dispose();
  }

  dispose(): void {
    for (const head of this.heads) this.remove(head);
    this.heads = [];
    this.black.dispose();
    this.cloth.round.dispose();
    this.cloth.square.dispose();
  }
}
