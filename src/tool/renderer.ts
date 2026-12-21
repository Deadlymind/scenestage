import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { demo } from "./models";
import { checkGLB, dimensions, type Settings } from "./scene";

function release(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.geometry.dispose();
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const value of Object.values(mat))
        if (value instanceof T.Texture) value.dispose();
      mat.dispose();
    }
  });
}
export function studio() {
  const canvas = document.createElement("canvas");
  if (
    !canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    })
  )
    throw Error(
      "WebGL 2 is unavailable. Turn on hardware acceleration in your browser.",
    );
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.05, 100);
  const pmrem = new T.PMREMGenerator(renderer),
    env = new RoomEnvironment(),
    texture = pmrem.fromScene(env, 0.025);
  scene.environment = texture.texture;
  scene.environmentIntensity = 0.64;
  env.dispose();
  pmrem.dispose();
  const key = new T.DirectionalLight("#ffffff", 2.9),
    rim = new T.DirectionalLight("#fff", 2.55),
    ambient = new T.HemisphereLight("#fff", "#e5d8cb", 0.9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -2.3,
    right: 2.3,
    top: 2.3,
    bottom: -2.3,
    near: 0.1,
    far: 16,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.009;
  key.shadow.bias = -0.00014;
  key.shadow.radius = 5;
  const shadow = new T.Mesh(
    new T.PlaneGeometry(16, 16),
    new T.ShadowMaterial({ opacity: 0.2, color: 0x171222 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.receiveShadow = true;
  const stage = new T.Group();
  scene.add(stage, key, rim, ambient, shadow);
  let count = 0,
    closed = false;
  const colors = new Map<T.MeshStandardMaterial, T.Color>();
  function mount(root: T.Object3D, custom: boolean) {
    if (closed) {
      release(root);
      return 0;
    }
    const bounds = new T.Box3().setFromObject(root, true),
      size = bounds.getSize(new T.Vector3());
    const center = bounds.getCenter(new T.Vector3()),
      radius = Math.max(size.x, size.y, size.z) / 2;
    if (!Number.isFinite(radius) || radius <= 1e-8) {
      release(root);
      throw Error("This model has no visible geometry.");
    }
    let next = 0;
    root.traverse((node) => {
      if (node instanceof T.Light) node.visible = false;
      if (node instanceof T.Mesh)
        next += Math.ceil(
          (node.geometry.index?.count ??
            node.geometry.attributes.position.count) / 3,
        );
    });
    if (!next || next > 2000000) {
      release(root);
      throw Error(
        "Choose a GLB with visible meshes and at most 2 million triangles.",
      );
    }
    colors.clear();
    release(stage);
    stage.clear();
    root.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      for (const mat of Array.isArray(node.material)
        ? node.material
        : [node.material]) {
        if (
          mat instanceof T.MeshStandardMaterial &&
          (custom || mat.userData.paint)
        )
          colors.set(mat, mat.color.clone());
      }
    });
    root.position.sub(center);
    stage.scale.setScalar(1 / radius);
    stage.add(root);
    shadow.position.y = -size.y / (radius * 2) - 0.008;
    count = next;
    return count;
  }
  async function load(file: File) {
    if (file.size > 60 * 1024 * 1024) throw Error("Choose a GLB under 60 MB.");
    const bytes = await file.arrayBuffer();
    checkGLB(bytes);
    const manager = new T.LoadingManager();
    manager.setURLModifier((url) => {
      if (!url.startsWith("blob:") && !url.startsWith("data:"))
        throw Error("External resources are disabled.");
      return url;
    });
    const asset = await new GLTFLoader(manager).parseAsync(bytes, "");
    return mount(asset.scene, true);
  }
  function paint(
    settings: Settings,
    result: HTMLCanvasElement,
    pixels: number,
  ) {
    if (!count || closed) return;
    const { w, h } = dimensions(settings.format, pixels);
    if (w !== canvas.width || h !== canvas.height)
      renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const angle = (settings.angle * Math.PI) / 180,
      tilt = (settings.tilt * Math.PI) / 180,
      azimuth = angle + (settings.light * Math.PI) / 180;
    const distance = 5.7 / Math.min(1, w / h);
    camera.position
      .set(
        Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(angle) * Math.cos(tilt),
      )
      .multiplyScalar(distance);
    camera.zoom = settings.zoom / 100;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const power = settings.power / 100;
    key.position.set(Math.sin(azimuth) * 3.1, 3.5, Math.cos(azimuth) * 3.1);
    key.color.set(settings.key);
    key.intensity = power * 2.85;
    rim.position.set(-Math.sin(azimuth) * 3, 2, -Math.cos(azimuth) * 3);
    rim.color.set(settings.rim);
    rim.intensity = power * 3.1;
    renderer.toneMappingExposure = 0.54 + 0.43 * power;
    shadow.visible = settings.shadow;
    for (const [m, c] of colors) {
      if (settings.tint) m.color.set(settings.tone);
      else m.color.copy(c);
    }
    renderer.render(scene, camera);
    if (result.width !== w || result.height !== h) {
      result.width = w;
      result.height = h;
    }
    const ctx = result.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    if (!settings.transparent) {
      const back = ctx.createLinearGradient(0, 0, w * 0.18, h);
      back.addColorStop(0, settings.backdrop);
      back.addColorStop(1, settings.floor);
      ctx.fillStyle = back;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(canvas, 0, 0);
  }
  return {
    load,
    paint,
    sample: (name: string) => mount(demo(name), false),
    dispose() {
      closed = true;
      release(stage);
      colors.clear();
      texture.dispose();
      key.shadow.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
