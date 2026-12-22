import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { demo } from "./models";
import {
  checkGLB,
  dimensions,
  orbitDistance,
  SceneError,
  type Settings,
} from "./scene";

function release(root: T.Object3D) {
  const materials = new Set<T.Material>();
  const geometries = new Set<T.BufferGeometry>();
  const textures = new Set<T.Texture>();
  const bitmaps = new Set<ImageBitmap>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line))
      return;
    geometries.add(o.geometry);
    if (o instanceof T.InstancedMesh) o.dispose();
    if (o instanceof T.SkinnedMesh) o.skeleton?.dispose();
    for (const mat of Array.isArray(o.material) ? o.material : [o.material])
      materials.add(mat);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const mat of materials) {
    for (const value of Object.values(mat))
      if (value instanceof T.Texture) textures.add(value);
    mat.dispose();
  }
  for (const texture of textures) {
    if (
      typeof ImageBitmap !== "undefined" &&
      texture.image instanceof ImageBitmap
    )
      bitmaps.add(texture.image);
    texture.dispose();
  }
  for (const bitmap of bitmaps) bitmap.close();
}
export function studio() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context)
    throw new SceneError(
      "WebGL 2 is unavailable. Turn on hardware acceleration in your browser.",
    );
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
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
    sphere = 1,
    closed = false;
  const colors = new Map<
    T.MeshStandardMaterial | T.MeshBasicMaterial,
    T.Color
  >();
  function mount(root: T.Object3D, custom: boolean) {
    if (closed) {
      release(root);
      return 0;
    }
    let next = 0;
    root.traverse((node) => {
      if (node instanceof T.Light) node.visible = false;
      if (node instanceof T.Mesh)
        next +=
          (node instanceof T.InstancedMesh ? node.count : 1) *
          Math.ceil(
            (node.geometry.index?.count ??
              node.geometry.attributes.position.count) / 3,
          );
    });
    if (!next || next > 2000000) {
      release(root);
      throw new SceneError(
        "Choose a GLB with visible meshes and at most 2 million triangles.",
      );
    }
    root.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(root, true),
      size = bounds.getSize(new T.Vector3());
    const center = bounds.getCenter(new T.Vector3()),
      radius = Math.max(size.x, size.y, size.z) / 2;
    if (!Number.isFinite(radius) || radius <= 1e-8) {
      release(root);
      throw new SceneError("This model has no visible geometry.");
    }
    sphere = size.length() / (2 * radius);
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
          (mat instanceof T.MeshStandardMaterial ||
            mat instanceof T.MeshBasicMaterial) &&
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
    if (!/\.glb$/i.test(file.name))
      throw new SceneError("Choose a binary glTF 2.0 file (.glb).");
    if (file.size > 60 * 1024 * 1024)
      throw new SceneError("Choose a GLB file no larger than 60 MB.");
    const bytes = await file.arrayBuffer();
    checkGLB(bytes);
    const manager = new T.LoadingManager();
    manager.setURLModifier((url) => {
      if (!url.startsWith("blob:") && !url.startsWith("data:"))
        throw new SceneError("External resources are disabled.");
      return url;
    });
    let failed = false;
    manager.onError = () => {
      failed = true;
    };
    const asset = await new GLTFLoader(manager)
      .parseAsync(bytes, "")
      .catch(() => {
        throw new SceneError(
          "Could not read this model. Check that it is an uncompressed GLB with embedded textures.",
        );
      });
    if (failed) {
      for (const loaded of asset.scenes) release(loaded);
      throw new SceneError(
        "A texture could not be decoded. Try embedding PNG or JPEG images.",
      );
    }
    return mount(asset.scene, true);
  }
  function paint(
    settings: Settings,
    result: HTMLCanvasElement,
    pixels: number,
  ) {
    const gl = renderer.getContext();
    if (!count || closed || gl.isContextLost())
      throw new SceneError(
        "The 3D preview is unavailable. Reload the page to try again.",
      );
    const { w, h } = dimensions(settings.format, pixels);
    if (w !== canvas.width || h !== canvas.height)
      renderer.setSize(w, h, false);
    if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h)
      throw new SceneError("Choose a smaller image size.");
    const angle = (settings.angle * Math.PI) / 180,
      tilt = (settings.tilt * Math.PI) / 180,
      azimuth = angle + (settings.light * Math.PI) / 180;
    const distance = orbitDistance(sphere, w / h);
    camera.position
      .set(
        Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(angle) * Math.cos(tilt),
      )
      .multiplyScalar(distance);
    camera.zoom = settings.zoom / 100;
    camera.up.set(
      -Math.sin(angle) * Math.sin(tilt),
      Math.cos(tilt),
      -Math.cos(angle) * Math.sin(tilt),
    );
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(
      w,
      h,
      (-w * settings.x) / 100,
      (-h * settings.y) / 100,
      w,
      h,
    );
    const power = settings.power / 100;
    const height = (settings.height * Math.PI) / 180;
    key.position
      .set(
        Math.sin(azimuth) * Math.cos(height),
        Math.sin(height),
        Math.cos(azimuth) * Math.cos(height),
      )
      .multiplyScalar(4.7);
    key.color.set(settings.key);
    key.intensity = power * 2.85;
    rim.position.set(-Math.sin(azimuth) * 3, 2, -Math.cos(azimuth) * 3);
    rim.color.set(settings.rim);
    rim.intensity = (power * 3.1 * settings.rimPower) / 100;
    ambient.intensity = (0.9 * settings.fill) / 100;
    scene.environmentIntensity = (0.64 * settings.fill) / 100;
    renderer.toneMappingExposure = 0.54 + 0.43 * power;
    shadow.visible = settings.shadow;
    renderer.shadowMap.enabled = settings.shadow;
    key.castShadow = settings.shadow;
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
      const direction = (settings.gradient * Math.PI) / 180;
      const dx = Math.sin(direction),
        dy = Math.cos(direction);
      const extent = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
      const back = ctx.createLinearGradient(
        w / 2 - dx * extent,
        h / 2 - dy * extent,
        w / 2 + dx * extent,
        h / 2 + dy * extent,
      );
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
    trim() {
      if (!closed) renderer.setSize(1, 1, false);
    },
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
