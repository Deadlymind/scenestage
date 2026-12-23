import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function demo(name: string) {
  const group = new T.Group();
  function finish(
    color: string,
    metalness = 0,
    roughness = 0.46,
    paint = false,
  ) {
    const material = new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
    });
    material.userData.paint = paint;
    return material;
  }
  const clay = finish("#bd522a", 0.07, 0.47, true),
    dark = finish("#26252a", 0.28, 0.28),
    silver = finish("#e0dace", 0.72, 0.26),
    ivory = finish("#f3ebde", 0.08, 0.39),
    black = finish("#111015", 0.1, 0.67);
  function mesh(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  function box(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) {
    return mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
  }
  function dial(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    face = false,
  ) {
    const obj = mesh(new T.CylinderGeometry(r, r, h, 64), mat, x, y, z);
    if (face) obj.rotation.x = Math.PI / 2;
    return obj;
  }
  if (name === "Camera") {
    box(silver, 0, 0.16, 0, 3.35, 0.32, 1.08, 0.12);
    box(clay, 0, 0.91, 0, 3.38, 1.36, 1.11, 0.125);
    box(silver, 0, 1.78, 0, 3.35, 0.54, 1.08, 0.13);
    box(clay, -1.29, 0.88, 0.52, 0.52, 1.26, 0.26, 0.12);
    box(black, 0.92, 1.79, 0.53, 0.81, 0.32, 0.08, 0.06);
    box(
      finish("#819caa", 0.55, 0.15),
      0.85,
      1.79,
      0.57,
      0.48,
      0.22,
      0.045,
      0.035,
    );
    dial(black, 0.12, 0.98, 0.57, 0.886, 0.16, true);
    dial(silver, 0.12, 0.98, 0.68, 0.82, 0.1, true);
    dial(dark, 0.12, 0.98, 0.89, 0.77, 0.37, true);
    for (let i = 0; i < 68; i++) {
      const a = (i * Math.PI) / 34;
      const b = box(
        black,
        0.12 + 0.77 * Math.cos(a),
        0.98 + 0.77 * Math.sin(a),
        0.91,
        0.021,
        0.036,
        0.285,
        0.005,
      );
      b.rotation.z = a;
    }
    dial(silver, 0.12, 0.98, 1.09, 0.756, 0.055, true);
    dial(black, 0.12, 0.98, 1.13, 0.699, 0.07, true);
    dial(dark, 0.12, 0.98, 1.174, 0.55, 0.029, true);
    dial(black, 0.12, 0.98, 1.195, 0.495, 0.035, true);
    const lens = mesh(
      new T.SphereGeometry(0.43, 48, 28),
      finish("#243345", 0.6, 0.07),
      0.12,
      0.98,
      1.203,
    );
    lens.scale.z = 0.3;
    for (const [size, z] of [
      [0.68, 1.162],
      [0.465, 1.211],
      [0.602, 1.169],
    ])
      mesh(new T.TorusGeometry(size, 0.008, 8, 64), silver, 0.12, 0.98, z);
    dial(dark, -1.06, 2.09, 0, 0.28, 0.1);
    dial(silver, -1.06, 2.145, 0, 0.267, 0.07);
    dial(finish("#d94624"), -1.06, 2.195, 0, 0.19, 0.05);
    for (const x of [0.55, 1.14]) {
      dial(dark, x, 2.1, 0, 0.237, 0.16);
      dial(silver, x, 2.19, 0, 0.245, 0.055);
      box(black, x, 2.218, 0.11, 0.016, 0.01, 0.13, 0.004);
    }
    dial(silver, -0.7, 1.23, 0.58, 0.097, 0.05, true);
    dial(finish("#fe5a33"), -0.7, 1.23, 0.63, 0.068, 0.053, true);
    for (let i = 0; i < 4; i++)
      box(
        dark,
        -1.24 + i * 0.088,
        1.8,
        0.542,
        0.042,
        0.12 + i * 0.03,
        0.035,
        0.015,
      );
    box(black, 0, 1, -0.57, 2.38, 1.32, 0.08, 0.07);
    box(finish("#38424f", 0.55, 0.2), 0, 1, -0.62, 2.17, 1.15, 0.03, 0.025);
  } else if (name === "Headset") {
    const band = mesh(
      new T.TorusGeometry(1.28, 0.083, 18, 84, Math.PI),
      silver,
      0,
      1.48,
      0,
    );
    band.scale.z = 1.75;
    const cushion = mesh(
      new T.TorusGeometry(1.33, 0.141, 18, 76, Math.PI * 0.72),
      clay,
      0,
      1.48,
      0,
    );
    cushion.rotation.z = Math.PI * 0.14;
    cushion.scale.z = 1.63;
    for (const side of [-1, 1]) {
      box(silver, side * 1.28, 1.25, 0, 0.12, 0.65, 0.18, 0.05);
      for (const [mat, x, r, w] of [
        [dark, 1.27, 0.72, 0.23],
        [clay, 1.42, 0.696, 0.22],
        [silver, 1.55, 0.495, 0.06],
        [clay, 1.59, 0.42, 0.06],
        [black, 1.02, 0.65, 0.31],
      ] as const) {
        const obj = dial(mat, side * x, 0.72, 0, r, w);
        obj.rotation.z = Math.PI / 2;
        obj.scale.z = 0.87;
      }
      const pad = mesh(
        new T.TorusGeometry(0.515, 0.19, 24, 64),
        dark,
        0.9 * side,
        0.72,
        0,
      );
      pad.rotation.y = Math.PI / 2;
      pad.scale.x = 0.86;
    }
  } else {
    const form = [
      [0, 0],
      [0.67, 0],
      [0.79, 0.06],
      [0.8, 0.17],
      [0.64, 1.45],
      [0.58, 1.7],
      [0.46, 1.85],
      [0.332, 1.94],
      [0.332, 2.35],
      [0.38, 2.42],
      [0.38, 2.5],
      [0.31, 2.5],
      [0.29, 2.35],
      [0.29, 1.92],
      [0.55, 1.56],
      [0.67, 0.15],
      [0, 0.14],
    ];
    const geo = new T.LatheGeometry(
      form.map(([x, y]) => new T.Vector2(x, y)),
      80,
    );
    mesh(geo, clay, 0, 0, 0);
    for (let i = 0; i < 22; i++) {
      const y = 0.22 + i * 0.05,
        r = 0.8 - (y - 0.17) * 0.125;
      mesh(new T.TorusGeometry(r, 0.017, 8, 80), ivory, 0, y, 0).rotation.x =
        Math.PI / 2;
    }
    mesh(
      new T.TorusGeometry(0.381, 0.019, 10, 80),
      silver,
      0,
      2.49,
      0,
    ).rotation.x = Math.PI / 2;
  }
  return group;
}
