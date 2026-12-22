// The products on the turntable: builds them, dresses them and keeps what has
// not changed, so that turning a slider only remakes what it touches.
import { type BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, RepeatWrapping, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Files } from "./files";
import { unit } from "./framing";
import { drawLabel, type Fonts } from "./label";
import { linear, type Rgb } from "./light";
import { dress, type Shared, type Wardrobe, wardrobe } from "./materials";
import { sizeOf } from "./measure";
import type { Product, StageSet } from "./set";
import { type Solid, solids, type Stuff } from "./shapes/products";
import { sample } from "./shapes/samples";
import type { Sheet } from "./sheet";

type Form = { pieces: Map<Stuff, BufferGeometry>; sheet: Sheet | null };
type Prop = {
  group: Group;
  form: string;
  skin: string;
  print: string;
  sheet: Sheet | null;
  clothes: Wardrobe | null;
  canvas: HTMLCanvasElement | null;
  texture: CanvasTexture | null;
  /** The own materials of an opened model, with the colours they came with. */
  model: { material: MeshStandardMaterial | MeshBasicMaterial; colour: Color }[] | null;
  used: number;
};

const keptForms = 24;
const keptProps = 16;

/** Joins the parts made of the same stuff, in units of the stage. */
function assemble(product: Product): Form {
  const { kind, dims } = product;
  const build = solids[kind];
  const solid: Solid = build ? build(dims) : kind === "camera" || kind === "headset" || kind === "vase" ? sample(kind, dims.size) : { parts: [], sheet: null };
  const sorted = new Map<Stuff, BufferGeometry[]>();
  for (const { stuff, shape } of solid.parts) sorted.set(stuff, [...(sorted.get(stuff) ?? []), shape]);
  const pieces = new Map<Stuff, BufferGeometry>();
  for (const [stuff, shapes] of sorted) {
    const whole = shapes.length === 1 ? shapes[0] : mergeGeometries(shapes);
    if (!whole) throw new Error(`The parts of ${kind} do not fit together.`);
    whole.scale(1 / unit, 1 / unit, 1 / unit);
    pieces.set(stuff, whole);
    if (shapes.length > 1) for (const shape of shapes) shape.dispose();
  }
  return { pieces, sheet: solid.sheet };
}

/** Fine lines, as on the edge of many sheets of paper. */
function sheets(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 4;
  const pen = canvas.getContext("2d");
  if (pen) {
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, 128, 4);
    for (let x = 0; x < 128; x += 4) {
      pen.fillStyle = x % 12 ? "#d8d4ca" : "#b9b3a5";
      pen.fillRect(x, 0, 2, 4);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export class Props {
  /** The turntable. */
  readonly table = new Group();
  private readonly forms = new Map<string, Form>();
  private readonly props = new Map<string, Prop>();
  private pages: CanvasTexture | null = null;
  /** Throws a shadow and is not seen itself. */
  private readonly unseen = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: DoubleSide });
  private round = 0;
  /** Points on the longer side of a label. */
  private fine = 2048;

  constructor(
    private readonly stage: Shared,
    private readonly files: Files,
  ) {}

  private form(product: Product): { key: string; form: Form } {
    const key = `${product.kind} ${JSON.stringify(product.dims)}`;
    let form = this.forms.get(key);
    if (!form) form = assemble(product);
    // Taken out and put back, so that the oldest one is always first.
    this.forms.delete(key);
    this.forms.set(key, form);
    return { key, form };
  }

  private empty(prop: Prop): void {
    prop.clothes?.dispose();
    prop.clothes = null;
    if (prop.model) for (const { material } of prop.model) material.dispose();
    prop.model = null;
    prop.group.clear();
  }

  /** Puts the products of a set on the turntable. `white` undoes the camera's white balance, for glowing screens. `fine` is how many points the labels get. */
  show(set: StageSet, fonts: Fonts, white: Rgb, fine: number): void {
    this.round++;
    this.fine = fine;
    this.table.clear();
    this.table.rotation.y = (set.camera.turn * Math.PI) / 180;
    for (const product of set.products) {
      const prop = this.prop(product, fonts);
      if (!prop) continue;
      prop.used = this.round;
      prop.group.position.set(product.x / unit, 0, product.z / unit);
      prop.group.rotation.y = (product.turn * Math.PI) / 180;
      const screen = product.kind === "phone" ? prop.clothes?.get("glow") : null;
      if (screen) screen.emissive.setRGB(0.92 * white[0], 0.92 * white[1], 0.92 * white[2]);
      this.table.add(prop.group);
    }
    this.table.updateMatrixWorld(true);
    // Glass has to know where its axis is.
    for (const product of set.products) {
      const look = this.props.get(product.id)?.clothes?.glass;
      if (!look) continue;
      const { elements } = (this.props.get(product.id) as Prop).group.matrixWorld;
      look.uGlass.value.set(product.dims.width / 2 / unit, elements[12], elements[14], 0.07);
      look.uGlassLevel.value = (product.dims.height - product.dims.cap - 5 - product.dims.height * 0.06) / unit;
    }
    this.tidy();
  }

  private prop(product: Product, fonts: Fonts): Prop | null {
    let prop = this.props.get(product.id);
    if (!prop) {
      prop = { group: new Group(), form: "", skin: "", print: "", sheet: null, clothes: null, canvas: null, texture: null, model: null, used: 0 };
      this.props.set(product.id, prop);
    }
    if (product.kind === "model") return this.model(prop, product);

    const { key, form } = this.form(product);
    prop.sheet = form.sheet;
    const { label } = product;
    if (form.sheet) {
      const print = JSON.stringify([key, label, product.body, Boolean(this.files.picture(label.picture)), this.fine]);
      if (print !== prop.print) {
        prop.canvas ??= document.createElement("canvas");
        const { width, height } = prop.canvas;
        drawLabel(prop.canvas, product, form.sheet, fonts, this.files.picture(label.picture), this.fine);
        if (!prop.texture || prop.canvas.width !== width || prop.canvas.height !== height) {
          prop.texture?.dispose();
          prop.texture = new CanvasTexture(prop.canvas);
          prop.texture.colorSpace = SRGBColorSpace;
          prop.texture.wrapS = RepeatWrapping;
          prop.texture.anisotropy = 8;
          prop.skin = "";
        }
        prop.texture.needsUpdate = true;
        prop.print = print;
      }
    }
    const skin = JSON.stringify([product.kind, product.body, product.trim, product.finish]);
    const shown = label.art !== "none";
    const whole = `${key} ${shown}`;
    if (whole !== prop.form || skin !== prop.skin) {
      this.empty(prop);
      this.pages ??= sheets();
      const { kind, finish } = product;
      prop.clothes = wardrobe(
        this.stage,
        // Only a bottle can be clear. Everything else would show that it is hollow.
        { body: product.body, trim: product.trim, finish: finish === "glass" && kind !== "bottle" ? "gloss" : finish, round: kind !== "box" && kind !== "book", metalTrim: kind === "phone", glossyTrim: kind === "mug", ownLabel: kind === "bottle" },
        prop.texture,
        this.pages,
      );
      for (const [stuff, shape] of form.pieces) {
        if (stuff === "label" && kind === "bottle" && !shown) continue;
        const hidden = stuff === "core";
        const mesh = new Mesh(shape, hidden ? this.unseen : prop.clothes.get(stuff));
        mesh.castShadow = true;
        mesh.receiveShadow = !hidden;
        prop.group.add(mesh);
      }
      prop.form = whole;
      prop.skin = skin;
    }
    return prop;
  }

  private model(prop: Prop, product: Product): Prop | null {
    const model = this.files.model(product.file);
    if (!model) return null;
    if (prop.form !== product.file) {
      this.empty(prop);
      const copy = model.copy();
      const own = new Map<unknown, MeshStandardMaterial | MeshBasicMaterial>();
      prop.model = [];
      copy.traverse((item: Object3D) => {
        if (!(item instanceof Mesh)) return;
        const swap = (material: unknown) => {
          if (!(material instanceof MeshStandardMaterial || material instanceof MeshBasicMaterial)) return material;
          let mine = own.get(material);
          if (!mine) {
            mine = material.clone();
            if (mine instanceof MeshStandardMaterial) dress(mine, this.stage);
            own.set(material, mine);
            prop.model?.push({ material: mine, colour: mine.color.clone() });
          }
          return mine;
        };
        item.material = Array.isArray(item.material) ? item.material.map(swap) : swap(item.material);
      });
      prop.group.add(copy);
      prop.form = product.file ?? "";
    }
    prop.group.scale.setScalar(product.dims.size / unit);
    for (const { material, colour } of prop.model ?? []) {
      if (product.tint) material.color.set(product.tint);
      else material.color.copy(colour);
    }
    return prop;
  }

  /** The colour a product has in the mirror of its neighbours. */
  tone(product: Product): Rgb {
    if (product.kind === "model") {
      if (product.tint) return linear(product.tint);
      const all = this.props.get(product.id)?.model ?? [];
      if (!all.length) return [0.4, 0.4, 0.4];
      const sum = all.reduce((total, { colour }) => [total[0] + colour.r, total[1] + colour.g, total[2] + colour.b], [0, 0, 0]);
      return [sum[0] / all.length, sum[1] / all.length, sum[2] / all.length];
    }
    return linear(product.kind === "phone" ? "#101417" : product.body);
  }

  /** Middle, radius and height of each product as a column, for reflections. */
  columns(set: StageSet): { x: number; z: number; radius: number; height: number; colour: Rgb }[] {
    return set.products.flatMap((product) => {
      const prop = this.props.get(product.id);
      if (!prop) return [];
      const size = sizeOf(product);
      const { elements } = prop.group.matrixWorld;
      return [{ x: elements[12], z: elements[14], radius: (size.width + size.depth) / 4 / unit, height: size.height / unit, colour: this.tone(product) }];
    });
  }

  private tidy(): void {
    for (const [key, form] of this.forms) {
      if (this.forms.size <= keptForms) break;
      if ([...this.props.values()].some((prop) => prop.form.startsWith(key))) continue;
      for (const shape of form.pieces.values()) shape.dispose();
      this.forms.delete(key);
    }
    if (this.props.size <= keptProps) return;
    for (const [id, prop] of [...this.props].sort((a, b) => a[1].used - b[1].used)) {
      if (this.props.size <= keptProps || prop.used === this.round) break;
      this.empty(prop);
      prop.texture?.dispose();
      this.props.delete(id);
    }
  }

  dispose(): void {
    for (const prop of this.props.values()) {
      this.empty(prop);
      prop.texture?.dispose();
    }
    this.props.clear();
    for (const form of this.forms.values()) for (const shape of form.pieces.values()) shape.dispose();
    this.forms.clear();
    this.unseen.dispose();
    this.pages?.dispose();
  }
}
