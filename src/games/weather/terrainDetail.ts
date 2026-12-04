// Phủ ảnh chất liệu chụp thật (Poly Haven, CC0) lên mặt đất và mặt đường của trò "Thời tiết vui".
//
// Màu chính vẫn lấy từ màu đỉnh (vertex color) do WeatherScene.ts tính và đổi lúc chơi (cỏ, cát, đá, tuyết, ướt),
// plugin chỉ nhân thêm độ sáng tối chi tiết của ảnh (đã chuẩn hoá quanh 1) và làm gồ ghề pháp tuyến.
// Ảnh được chiếu theo trục x–z của thế giới nên không cần UV.
//
// Ảnh (public/assets/weather/, tạo bằng Python từ ảnh gốc 1k, thu về 512 px):
// - ground-albedo.jpg: R = chi tiết cỏ, G = cát, B = đá (xám, 0,5 = giữ nguyên màu).
// - ground-normal-1.jpg: R, G = pháp tuyến cỏ (x, y); B = pháp tuyến cát x.
// - ground-normal-2.jpg: R = pháp tuyến cát y; G, B = pháp tuyến đá (x, y).
// - asphalt.jpg: R, G = pháp tuyến nhựa đường; B = chi tiết nhựa đường.
// Mặt nước: ảnh pháp tuyến gợn sóng (vẽ bằng code) chiếu hai lớp trôi ngược chiều nhau theo `time`.
// Bản đồ trộn (splat): R = tỉ lệ cát, G = tỉ lệ đá, còn lại là cỏ; B = sân phố (chi tiết nhạt đi); trải trên hình chữ nhật `rect` của mặt đất.

import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { Material } from '@babylonjs/core/Materials/material'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'

export type TerrainTextures =
  | { kind: 'ground'; albedo: BaseTexture; normal1: BaseTexture; normal2: BaseTexture; splat: BaseTexture; rect: [number, number, number, number] }
  | { kind: 'road'; asphalt: BaseTexture }
  | { kind: 'water'; normal: BaseTexture }

export class TerrainDetailPlugin extends MaterialPluginBase {
  /** Số lần lặp ảnh trên mỗi mét: cỏ, cát, đá, nhựa đường. */
  tile = [0.45, 0.35, 0.18, 0.5]
  /** Độ đậm của chi tiết màu và độ gồ ghề. */
  albedoStrength = 1
  bumpStrength = 0.6
  /** Thời gian (giây) cho gợn nước trôi. */
  time = 0
  private tex: TerrainTextures

  constructor(material: Material, tex: TerrainTextures) {
    super(material, 'TerrainDetail', 200, { TERRAINDETAIL: false, TD_ROAD: false, TD_WATER: false }, true, true)
    this.tex = tex
  }

  getClassName() {
    return 'TerrainDetailPlugin'
  }

  isCompatible(lang: ShaderLanguage) {
    return lang === ShaderLanguage.GLSL
  }

  private textures(): BaseTexture[] {
    const t = this.tex
    return t.kind === 'road' ? [t.asphalt] : t.kind === 'water' ? [t.normal] : [t.albedo, t.normal1, t.normal2, t.splat]
  }

  isReadyForSubMesh(_d: MaterialDefines, _s: Scene, _e: AbstractEngine, _sm: SubMesh) {
    return this.textures().every((x) => x.isReady())
  }

  prepareDefines(defines: MaterialDefines, _scene: Scene, _mesh: AbstractMesh) {
    defines['TERRAINDETAIL'] = true
    defines['TD_ROAD'] = this.tex.kind === 'road'
    defines['TD_WATER'] = this.tex.kind === 'water'
  }

  getSamplers(samplers: string[]) {
    samplers.push('tdAlbedo', 'tdNor1', 'tdNor2', 'tdSplat', 'tdAsphalt', 'tdWater')
  }

  getActiveTextures(active: BaseTexture[]) {
    active.push(...this.textures())
  }

  hasTexture(t: BaseTexture) {
    return this.textures().includes(t)
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'tdTile', size: 4, type: 'vec4' },
        { name: 'tdRect', size: 4, type: 'vec4' },
        { name: 'tdStrength', size: 2, type: 'vec2' },
      ],
      fragment: `#ifdef TERRAINDETAIL
uniform vec4 tdTile;
uniform vec4 tdRect;
uniform vec2 tdStrength;
#endif`,
    }
  }

  bindForSubMesh(ubo: UniformBuffer) {
    const [g, s, r, a] = this.tile
    ubo.updateFloat4('tdTile', g, s, r, a)
    ubo.updateFloat2('tdStrength', this.albedoStrength, this.bumpStrength)
    const t = this.tex
    if (t.kind === 'water') {
      ubo.updateFloat4('tdRect', this.time * 0.05, this.time * 0.03, -this.time * 0.04, this.time * 0.045)
      ubo.setTexture('tdWater', t.normal)
    } else if (t.kind === 'road') {
      ubo.updateFloat4('tdRect', 0, 0, 1, 1)
      ubo.setTexture('tdAsphalt', t.asphalt)
    } else {
      const [x0, z0, x1, z1] = t.rect
      ubo.updateFloat4('tdRect', x0, z0, 1 / (x1 - x0), 1 / (z1 - z0))
      ubo.setTexture('tdAlbedo', t.albedo)
      ubo.setTexture('tdNor1', t.normal1)
      ubo.setTexture('tdNor2', t.normal2)
      ubo.setTexture('tdSplat', t.splat)
    }
  }

  getCustomCode(shaderType: string) {
    if (shaderType !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef TERRAINDETAIL
#if defined(TD_ROAD)
uniform sampler2D tdAsphalt;
#elif defined(TD_WATER)
uniform sampler2D tdWater;
#else
uniform sampler2D tdAlbedo;
uniform sampler2D tdNor1;
uniform sampler2D tdNor2;
uniform sampler2D tdSplat;
#endif
#endif`,
      // Sau khi có màu bề mặt và pháp tuyến, trước khi tính ánh sáng.
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `#ifdef TERRAINDETAIL
{
  vec2 tdP = vPositionW.xz;
#if defined(TD_ROAD)
  vec3 tdA = texture2D(tdAsphalt, tdP * tdTile.w).rgb;
  float tdDet = tdA.b * 2.0;
  vec2 tdN = tdA.rg * 2.0 - 1.0;
#elif defined(TD_WATER)
  float tdDet = 1.0;
  vec2 tdN = texture2D(tdWater, tdP * tdTile.x + tdRect.xy).rg + texture2D(tdWater, tdP * tdTile.y * 1.7 + tdRect.zw).rg - 1.0;
#else
  vec3 tdW3 = texture2D(tdSplat, (tdP - tdRect.xy) * tdRect.zw).rgb;
  float tdWs = tdW3.r;
  float tdWr = tdW3.g;
  float tdWg = max(0.0, 1.0 - tdWs - tdWr);
  vec2 tdUg = tdP * tdTile.x;
  vec2 tdUs = tdP * tdTile.y;
  vec2 tdUr = tdP * tdTile.z;
  float tdDet = 2.0 * (texture2D(tdAlbedo, tdUg).r * tdWg + texture2D(tdAlbedo, tdUs).g * tdWs + texture2D(tdAlbedo, tdUr).b * tdWr);
  vec3 tdN1g = texture2D(tdNor1, tdUg).rgb;
  float tdN1s = texture2D(tdNor1, tdUs).b;
  vec3 tdN2s = texture2D(tdNor2, tdUs).rgb;
  vec3 tdN2r = texture2D(tdNor2, tdUr).rgb;
  vec2 tdN = (tdN1g.rg * tdWg + vec2(tdN1s, tdN2s.r) * tdWs + tdN2r.gb * tdWr) * 2.0 - 1.0;
  tdDet = mix(tdDet, 1.0, tdW3.b * 0.75);
  tdN *= 1.0 - tdW3.b * 0.75;
#endif
  surfaceAlbedo *= mix(1.0, tdDet, tdStrength.x);
  vec3 tdT = normalize(vec3(1.0, 0.0, 0.0) - normalW * normalW.x);
  vec3 tdB = cross(tdT, normalW);
  normalW = normalize(normalW + (tdT * tdN.x + tdB * tdN.y) * tdStrength.y);
}
#endif`,
    }
  }
}
