import * as THREE from 'three';

const VERT = 'varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
/** Reads a colour, dropping invalid pixels so that one bad value cannot spread through the blurs. */
const SAFE = 'vec3 safe(vec3 c, float top){ return c.r >= 0. && c.g >= 0. && c.b >= 0. ? min(c, vec3(top)) : vec3(0.); }';
const val = <T>(value: T) => ({ value });
const target = (depth = false, samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

/** The brightest a thing gets in the soft copy, in averages of the scene. Lamps and neon (up to 9, see rooms.ts) keep all of their glow. */
const SOFT_TOP = 10;

/** Focus: 0 sharp, 1 fully soft. Close things stay crisp; the far side of the room melts, like a photo of a toy. */
const FOCUS = `uniform sampler2D depth; uniform vec2 clip, focus;
  float dist(vec2 p){ float z = texture2D(depth, p).r; return clip.x * clip.y / (clip.y - z * (clip.y - clip.x)); }
  float soft(float d){ return max(smoothstep(focus.x, focus.y, d), .55 * smoothstep(4.2, 1.4, d)); }`;

/** Camera effects in one small chain: depth of field and bloom share cheap blurred copies, then a single final pass. */
export class Post {
  private scene = target(true, 4); private near = [target(), target()]; private glow = [target(), target()];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private holder = new THREE.Scene();
  private clip = val(new THREE.Vector2()); private focus = val(new THREE.Vector2(50, 230));
  /** `top`: a glint of the sun on a plane is hundreds of times as bright as the sky behind it. Uncut, the little of it that leaks into the soft copy stands in the sky as a white spot. */
  private down = pass(`varying vec2 u; uniform sampler2D map; uniform vec2 px; uniform float top; ${FOCUS} ${SAFE}
    void main(){ vec4 o = vec4(0.); for (int i = 0; i < 4; i++) { vec2 p = u + (vec2(float(i % 2), float(i / 2)) - .5) * px * 2.; float w = .015 + soft(dist(p)); o += vec4(safe(texture2D(map, p).rgb, top), 1.) * w; } gl_FragColor = o * .25; }`,
    { map: val(null), px: val(new THREE.Vector2()), top: val(1), depth: val(null), clip: this.clip, focus: this.focus });
  private bright = pass(`varying vec2 u; uniform sampler2D map; uniform vec2 px; uniform float cut; ${SAFE}
    void main(){ vec3 o = vec3(0.); float n = 0.; for (int i = 0; i < 9; i++) { vec3 c = safe(texture2D(map, u + (vec2(float(i % 3), float(i / 3)) - 1.) * px * 2.6).rgb, 1e4); float l = max(c.r, max(c.g, c.b)), w = 1. / (1. + l / cut); o += c * max(0., l - cut) / max(l, 1e-4) * w; n += w; } gl_FragColor = vec4(min(o / n, vec3(cut * 14.)), 1.); }`,
    { map: val(null), px: val(new THREE.Vector2()), cut: val(1) });
  private blur = pass(`varying vec2 u; uniform sampler2D map; uniform vec2 dir;
    void main(){ vec4 o = texture2D(map, u) * .2270; o += (texture2D(map, u + dir * 1.3846) + texture2D(map, u - dir * 1.3846)) * .3162; o += (texture2D(map, u + dir * 3.2308) + texture2D(map, u - dir * 3.2308)) * .0703; gl_FragColor = o; }`,
    { map: val(null), dir: val(new THREE.Vector2()) });
  private final = pass(`varying vec2 u; uniform sampler2D map, blurred, glow; uniform float speed, ratio; ${FOCUS} ${SAFE}
    #include <common>
    void main(){
      vec2 to = u - vec2(.5, .53); float r = length(to * vec2(min(ratio, 1.6), 1.)), pull = speed * smoothstep(.28, .85, r) * .085;
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 c;
      if (pull > .002) { c = vec3(0.); for (int i = 0; i < TAPS; i++) c += safe(texture2D(map, u - to * pull * (float(i) + n) / float(TAPS)).rgb, 30.); c /= float(TAPS); } else c = safe(texture2D(map, u).rgb, 1e4);
      vec4 b = texture2D(blurred, u); c = mix(c, b.rgb / max(b.a, 1e-4), smoothstep(.04, .5, soft(dist(u))));
      c += texture2D(glow, u).rgb * .20; c *= 1. - .30 * smoothstep(.35, 1.05, r);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (n - .5) * .022 * (1. - .6 * gl_FragColor.g);
    }`, { map: val(null), blurred: val(null), glow: val(null), speed: val(0), ratio: val(1), depth: val(null), clip: this.clip, focus: this.focus }, { TAPS: 8 });

  constructor(private r: THREE.WebGLRenderer) {
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.quad.frustumCulled = false; this.holder.add(this.quad);
  }
  resize(w: number, h: number, samples: number, taps: number) {
    if (this.scene.samples !== samples) { this.scene.samples = samples; this.scene.dispose(); }
    if (this.final.defines.TAPS !== taps) { this.final.defines.TAPS = taps; this.final.needsUpdate = true; }
    this.scene.setSize(w, h); for (const x of this.near) x.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); for (const x of this.glow) x.setSize(Math.ceil(w / 8), Math.ceil(h / 8));
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.holder, this.cam); }
  private soften(pair: THREE.WebGLRenderTarget[], spread: number) {
    const [a, b] = pair, u = this.blur.uniforms;
    u.map.value = a.texture; u.dir.value.set(spread / a.width, 0); this.run(this.blur, b); u.map.value = b.texture; u.dir.value.set(0, spread / a.height); this.run(this.blur, a);
  }
  /** level: average room brightness. focus: distances where things start to soften and are fully soft. */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, o: { speed: number; level: number; focus: [number, number] }) {
    const r = this.r; r.info.autoReset = false; r.info.reset();
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    this.clip.value.set(camera.near, camera.far); this.focus.value.set(...o.focus);
    const tex = this.scene.texture, px = new THREE.Vector2(1 / this.scene.width, 1 / this.scene.height), d = this.down.uniforms, b = this.bright.uniforms, f = this.final.uniforms;
    d.map.value = tex; d.px.value.copy(px); d.top.value = o.level * SOFT_TOP; d.depth.value = this.scene.depthTexture; this.run(this.down, this.near[0]); this.soften(this.near, 1); this.soften(this.near, 1.6);
    b.map.value = tex; b.px.value.copy(px); b.cut.value = o.level * 3.4; this.run(this.bright, this.glow[0]); this.soften(this.glow, 1); this.soften(this.glow, 2.2);
    f.map.value = tex; f.blurred.value = this.near[0].texture; f.glow.value = this.glow[0].texture; f.depth.value = this.scene.depthTexture; f.speed.value = o.speed; f.ratio.value = camera.aspect;
    this.run(this.final, null); r.info.autoReset = true;
  }
}
