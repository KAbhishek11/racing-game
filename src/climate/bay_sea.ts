import * as THREE from 'three';
import { NOISE, type V3, tone } from './shore_air';

/**
 * Moving water for a bay that is only painted on the sky: a piece of that dome, just in front of it, that lays waves over the painted blue and lets the sun glitter where they mirror it.
 * Waves run on a level sea `high` below the eye, so they get finer towards the horizon by themselves, and even out where they would be smaller than a point of the picture. The painted horizon, coast and sails stay as they are.
 * `mid` and `r` as the dome has them; `wide`: degrees to either side of +x. `by`: how bright white is on screen.
 */
export function baySea(mid: V3, r: number, sun: THREE.Vector3, wide: number, high: number, t: THREE.IUniform, by: number) {
  const at: number[] = [], index: number[] = [], n = 40, m = 8, RAD = Math.PI / 180, g = new THREE.BufferGeometry();
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n * 2 - 1) * wide * RAD, e = -(.3 + 39.2 * j / m) * RAD; at.push(mid[0] + r * Math.cos(e) * Math.cos(a), mid[1] + r * Math.sin(e), mid[2] + r * Math.cos(e) * Math.sin(a)); if (i < n && j < m) { const k = j * (n + 1) + i; index.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { t, mid: { value: new THREE.Vector3(...mid) }, sun: { value: sun }, high: { value: high }, crest: tone('#a8dcea', by), trough: tone('#0f4a76', by), glint: tone('#fff0cc', by) },
    vertexShader: 'uniform vec3 mid; varying vec3 p; void main() { p = position - mid; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t, high; uniform vec3 sun, crest, trough, glint; varying vec3 p; ${NOISE}
      float waves(vec2 q, vec3 fine) { return (airNoise(q * vec2(.052, .021) + vec2(t * .16, t * .02)) - .5) * 1.5 * fine.x + (airNoise(q.yx * vec2(.058, .15) + q * .05 + vec2(-t * .1, t * .3)) - .5) * .85 * fine.y + (airNoise(q * vec2(.42, .2) + q.yx * vec2(.13, -.1) + vec2(t * .55, -t * .17)) - .5) * .42 * fine.z; }
      void main() { vec3 d = normalize(p); float down = max(-d.y, .004); vec2 q = d.xz / down * high; float away = length(q);
        // How much sea one point of the picture covers, from front to back: waves shorter than that are not seen one by one
        float cover = away * length(vec2(dFdx(down), dFdy(down))) / down; vec3 fine = 1. - smoothstep(vec3(7., 2.6, .9), vec3(26., 9., 3.4), vec3(cover));
        float w = waves(q, fine), sharp = max(.35, cover * .6); vec2 lean = vec2(waves(q + vec2(sharp, 0.), fine) - w, waves(q + vec2(0., sharp), fine) - w) / sharp;
        float face = dot(lean, d.xz / length(d.xz)), edge = smoothstep(.02, .06, down);
        // A side turned to us shows deep water, one turned away the pale sky
        float light = smoothstep(.0, .16, face), dark = smoothstep(.0, -.16, face); float a = (light * .2 + dark * .3) * edge; vec3 c = mix(trough, crest, light / max(light + dark, .001)) * a;
        // The slope that would mirror the sun, and how likely the sea has it
        vec3 h = normalize(sun - d); vec2 need = -h.xz / h.y; float path = exp(-dot(need, need) * 21.), broad = (1. - fine.z) * .5; if (path > .01) { vec2 k = q * vec2(.62, .5); float s = airNoise(k + lean * 5. + vec2(t * .7, t * .22)) * .5 + airNoise(k.yx * 1.9 - vec2(t * .9, -t * .4) + lean * 7.) * .5; float near = 1. - smoothstep(.12, .5, cover); s = mix(s, s * .62 + airNoise(q * vec2(2.7, 3.4) + lean * 6. + vec2(t * 1.1, -t * .6)) * .38, near);
        float spark = smoothstep(.70, .80, s + near * .015 + path * .13) * path * 1.5 * (1. - broad * .8); c += glint * (min(spark, .95) + path * path * (.10 + .30 * broad)) * smoothstep(.008, .03, down); }
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); o.name = 'glitter'; o.frustumCulled = false; o.renderOrder = -1; return o;
}
