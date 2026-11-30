/**
 * Shared world-bending uniforms so the entire highway, props, bridges, traffic,
 * and pickups curve smoothly in real time while keeping lane math exact.
 */
export const curveUniforms = {
  uCurveX: { value: 0 },
  uCurveY: { value: 0 }
};

export function applyRoadCurve(material) {
  material.customProgramCacheKey = () => 'moto_rush_road_curve_v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCurveX = curveUniforms.uCurveX;
    shader.uniforms.uCurveY = curveUniforms.uCurveY;
    shader.vertexShader =
      `uniform float uCurveX;\nuniform float uCurveY;\n` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 worldPos = modelMatrix * vec4( transformed, 1.0 );
        float curveDist = max(0.0, -worldPos.z);
        float curveFactor = curveDist * curveDist * 0.00018;
        worldPos.x += uCurveX * curveFactor;
        worldPos.y += uCurveY * curveFactor * 0.35;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        `
      );
  };
  return material;
}
