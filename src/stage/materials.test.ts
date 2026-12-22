import { MeshStandardMaterial, ShaderLib, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from "three";
import { expect, it } from "vitest";
import { dress, paper, paperLook, shared } from "./materials";

/** Runs the changes on the shader that this version of three.js really has. */
function changed(material: { onBeforeCompile: (shader: WebGLProgramParametersWithUniforms, renderer: WebGLRenderer) => void }, source: { fragmentShader: string; vertexShader: string }): string {
  const shader = { fragmentShader: source.fragmentShader, vertexShader: source.vertexShader, uniforms: {} };
  material.onBeforeCompile(shader as WebGLProgramParametersWithUniforms, null as unknown as WebGLRenderer);
  return shader.fragmentShader;
}

it("finds its places in the shaders of three.js", () => {
  const stage = shared();
  const solid = changed(dress(new MeshStandardMaterial(), stage), ShaderLib.physical);
  expect(solid).toContain("vec3 studioSeen(");
  expect(solid).toContain("reflectedLight.indirectSpecular += studioSeen(");
  expect(solid).toContain("texture2D(map, vMapUv, -0.8)");
  expect(solid).toContain("texture2D(emissiveMap, vEmissiveMapUv, -0.8)");
  // The names that the added lines rely on.
  for (const name of ["reflectedLight", "metalnessFactor", "clearcoatSpecularIndirect"]) expect(ShaderLib.physical.fragmentShader + solid).toContain(name);

  const sheet = changed(paper(stage, paperLook(), { value: null as never }, true, true), ShaderLib.lambert);
  expect(sheet).toContain("#define STAGE_CATCH");
  expect(sheet).toContain("gl_FragColor = vec4(outgoingLight, stageCover);");
  expect(sheet).toContain("directionalLightShadow.shadowRadius * stageSpread");
  expect(sheet.includes("5.588238 * uTaken"), "the grain of soft shadows moves").toBe(true);
});
