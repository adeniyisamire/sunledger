/** A satellite globe: real day and night, a data layer, borders and pins. */
import * as THREE from 'three';
import { again, around, LAND, LIGHTS, picture } from './imagery';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface Pin { lat: number; lon: number; text: string; main?: boolean }
export interface Dot { lat: number; lon: number; name: string; people: number; color: [number, number, number]; /** Shown only close up. */ small?: boolean }
export interface Paint { (ctx: CanvasRenderingContext2D, w: number, h: number): void }

const RAD = Math.PI / 180;
export const toVector = (lat: number, lon: number, r = 1): THREE.Vector3 =>
  new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)).multiplyScalar(r);
export const toPlace = (v: { x: number; y: number; z: number }): { lat: number; lon: number } => {
  const r = Math.hypot(v.x, v.y, v.z);
  return { lat: Math.asin(v.y / r) / RAD, lon: Math.atan2(-v.z, v.x) / RAD };
};
/** Where the sun is overhead, good to about a quarter of a degree. */
export function overhead(when: Date): { lat: number; lon: number } {
  const d = when.getTime() / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD, sidereal = 280.46062 + 360.98564737 * d;
  return { lat: Math.asin(Math.sin(e) * Math.sin(l)) / RAD, lon: ((((ra - sidereal) % 360) + 540) % 360) - 180 };
}

const VERT = `varying vec2 u; varying vec3 n; varying vec3 p; void main(){ u=uv; n=normalize(position); vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const EARTH = `uniform sampler2D day, night, data, lines; uniform vec3 sun; uniform float hasDay, hasNight, layer, near; uniform sampler2D nearDay, nearNight; uniform vec4 box; varying vec2 u; varying vec3 n; varying vec3 p;
void main(){
  vec3 photo = mix(vec3(.03,.07,.16), texture2D(day,u).rgb, hasDay);
  float light = smoothstep(-.14,.22,dot(n,sun));
  vec3 lamps = texture2D(night,u).rgb*hasNight;
  vec3 real = photo*(.05+1.12*light) + (1.-light)*(lamps*lamps*vec3(1.9,1.6,1.1) + photo*vec3(.05,.08,.16));
  vec4 d = texture2D(data,u);
  float grey = dot(photo,vec3(.3,.55,.15));
  vec3 quiet = mix(vec3(.014,.03,.075), vec3(.10,.15,.26), smoothstep(.05,.75,grey));
  vec3 mapped = mix(quiet, d.rgb*(.86+.3*grey), d.a);
  vec3 c = mix(real, mapped, layer);
  vec2 q = (u-box.xy)/box.zw; vec2 e = min(q,1.-q); float m = near*smoothstep(0.,.16,min(e.x,e.y));
  if (m > 0.) {
    vec3 glow = max(texture2D(nearNight,q).rgb-vec3(.13,.13,.16),0.)*1.35;
    c = mix(c, texture2D(nearDay,q).rgb*vec3(.72,.86,1.12)*.92 + glow*vec3(1.3,.98,.5), m);
  }
  float line = texture2D(lines,u).r*(1.-.85*m); c += line*vec3(.55,.68,1.)*mix(.16,.34,layer);
  vec3 v = normalize(cameraPosition-p); float rim = pow(1.-max(dot(n,v),0.),3.2);
  c += rim*vec3(.22,.45,1.)*mix(.35+.5*light,.75,layer);
  gl_FragColor=vec4(c,1.);
}`;
const AIR = `uniform vec3 sun; uniform float layer; varying vec3 n; varying vec3 p; void main(){ float t=clamp(-dot(n,normalize(cameraPosition-p))/.38,0.,1.); float s=mix(.12+.88*smoothstep(-.35,.45,dot(n,sun)),.62,layer); float a=t*t*t*s*.62; gl_FragColor=vec4(vec3(.30,.55,1.)*a,a); }`;

const DOT_V = `attribute vec3 tint; attribute float big; uniform float dist, scale, show; varying vec3 k; varying float a; void main(){ k=tint; float near=clamp((3.6-dist)/2.4,0.,1.), b=max(big,0.); a=big<-.5 ? .8*smoothstep(1.75,1.35,dist) : show*mix(.7+.3*b, 1., near); vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=scale*(big<-.5 ? 3.2 : 2.2+4.2*b*b+near*(2.2+4.*b)); gl_Position=projectionMatrix*p; }`;
const DOT_F = `varying vec3 k; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; float s=1.-smoothstep(.55,1.,r); if (s*a<.02) discard; gl_FragColor=vec4(k*(1.+.35*(1.-r)),s*a); }`;

export class Globe {
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100);
  private controls: OrbitControls; private ball: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; private uniforms: Record<string, THREE.IUniform>;
  private canvas2d = document.createElement('canvas'); private dataTexture: THREE.CanvasTexture;
  private frame = 0; private dirty = true; private stopped = false; private flight: { from: THREE.Vector3; to: THREE.Vector3; start: number; ms: number } | null = null;
  private pins: { pin: Pin; el: HTMLElement; at: THREE.Vector3 }[] = []; private watch: ResizeObserver; private layerTo = 1; private shift = { x: 0, y: 0 }; private fit = 3.4; private closeness = 1;
  private dots: { list: Dot[]; at: THREE.Vector3[]; mesh: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> } | null = null; private towns: { el: HTMLElement; at: THREE.Vector3 }[] = []; private named = 0; private namedFrom = new THREE.Vector3(); private close = 0; private asked = 0; dotsShown = 0;
  idle: boolean; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches; private last = 0;

  constructor(private box: HTMLElement, private labels: HTMLElement, file: (name: string) => string, on: { pick: (lat: number, lon: number, dot: number) => void; hover: (at: { lat: number; lon: number; x: number; y: number; dot: number } | null) => void; still?: boolean }) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2));
    box.prepend(this.renderer.domElement);
    const small = innerWidth < 800 || this.renderer.capabilities.maxTextureSize < 4096;
    this.canvas2d.width = small ? 1536 : 2048; this.canvas2d.height = this.canvas2d.width / 2;
    this.dataTexture = new THREE.CanvasTexture(this.canvas2d); this.dataTexture.anisotropy = 4;
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
    this.uniforms = { day: { value: blank }, night: { value: blank }, data: { value: this.dataTexture }, lines: { value: blank }, sun: { value: new THREE.Vector3(1, 0, 0) }, hasDay: { value: 0 }, hasNight: { value: 0 }, layer: { value: 1 }, near: { value: 0 }, nearDay: { value: blank }, nearNight: { value: blank }, box: { value: new THREE.Vector4(0, 0, 1, 1) } };
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80), new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: EARTH }));
    const air = new THREE.Mesh(new THREE.SphereGeometry(1.08, 96, 64), new THREE.ShaderMaterial({ uniforms: { sun: this.uniforms.sun, layer: this.uniforms.layer }, vertexShader: VERT, fragmentShader: AIR, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.scene.add(this.ball, air, this.stars());
    const load = (name: string, key: string, flag: string) => new THREE.TextureLoader().load(file(name), (t) => { t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; this.uniforms[key].value = t; this.uniforms[flag].value = 1; this.touch(); }, undefined, () => {});
    load(small ? 'earth-day-small.jpg' : 'earth-day.jpg', 'day', 'hasDay'); load('earth-night.jpg', 'night', 'hasNight');
    this.setTime(new Date());

    this.camera.position.copy(toVector(30, -100, 3.4));
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.07, minDistance: 1.06, maxDistance: 9 });
    this.idle = !this.calm;
    if (on.still) { this.controls.enableZoom = false; this.renderer.domElement.style.touchAction = 'pan-y'; }
    const wake = () => { this.idle = false; this.flight = null; this.touch(); };
    this.controls.addEventListener('end', () => (this.closeness = this.camera.position.length() / this.fit));
    this.controls.addEventListener('start', wake); this.controls.addEventListener('change', () => this.touch());

    let down = { x: 0, y: 0 };
    const c = this.renderer.domElement;
    c.setAttribute('aria-hidden', 'true');
    c.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
    c.addEventListener('pointerup', (e) => { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) { const p = this.under(e); if (p) on.pick(p.lat, p.lon, this.dotAt(p, e.pointerType === 'mouse' ? 8 : 16)); } });
    c.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.buttons) { on.hover(null); return; } const p = this.under(e), b = box.getBoundingClientRect(); on.hover(p && { ...p, dot: this.dotAt(p, 7), x: e.clientX - b.left, y: e.clientY - b.top }); });
    c.addEventListener('pointerleave', () => on.hover(null));
    this.watch = new ResizeObserver(() => this.size()); this.watch.observe(box); this.size();
    this.loop(0);
  }

  private stars() {
    const at = new Float32Array(2400 * 3), tint = new Float32Array(2400 * 3);
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2400; i++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(40), b = 0.25 + 0.75 * r() ** 4; at.set([v.x, v.y, v.z], i * 3); tint.set([b * 0.85, b * 0.92, b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false }));
  }
  private under(e: PointerEvent) {
    const b = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.camera);
    const hit = ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), new THREE.Vector3());
    return hit && toPlace(hit);
  }
  /** The largest city within a few pixels of a spot, or -1. */
  private dotAt(p: { lat: number; lon: number }, px: number): number {
    if (!this.dots || !(this.dotsShown > 0.5 || this.camera.position.length() < 1.6)) return -1;
    const v = toVector(p.lat, p.lon), reach = Math.cos((px * 2 * (this.camera.position.length() - 1) * Math.tan(19 * RAD)) / Math.max(1, this.box.clientHeight));
    const far = this.camera.position.length() > 1.55, list = this.dots.list;
    return this.dots.at.findIndex((a, i) => a.dot(v) > reach && !(far && list[i].small));
  }
  /** Every city as a point of light, largest first. */
  setDots(list: Dot[]) {
    const n = list.length, g = new THREE.BufferGeometry(), spot = new Float32Array(n * 3), tint = new Float32Array(n * 3), big = new Float32Array(n), at = list.map((d) => toVector(d.lat, d.lon));
    list.forEach((d, i) => { const j = n - 1 - i; at[i].clone().multiplyScalar(1.0012).toArray(spot, j * 3); tint.set(d.color.map((c) => c / 255), j * 3); big[j] = d.small ? -1 : Math.min(1, Math.max(0, (Math.log10(d.people) - 4.7) / 2.6)); });
    g.setAttribute('position', new THREE.BufferAttribute(spot, 3)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); g.setAttribute('big', new THREE.BufferAttribute(big, 1));
    const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { dist: { value: 3 }, scale: { value: this.renderer.getPixelRatio() }, show: { value: 0 } }, vertexShader: DOT_V, fragmentShader: DOT_F, transparent: true, depthWrite: false }));
    if (this.dots) this.scene.remove(this.dots.mesh);
    this.dots = { list, at, mesh }; this.scene.add(mesh); this.touch();
  }
  /** How strongly the city points show, 0 to 1. Close up they always show. */
  showDots(v: number) { this.dotsShown = v; this.touch(); }
  /** Flies down to a city and lays NASA's close-up pictures over the globe when they arrive. */
  dive(lat: number, lon: number) {
    const turn = ++this.asked, box = around(lat, lon, 4), px = Math.min(this.renderer.capabilities.maxTextureSize, innerWidth < 800 ? 768 : 1280);
    this.down(lat, lon, 1.3);
    const get = (layer: string) => again(() => new THREE.TextureLoader().loadAsync(picture(layer, box, px)), () => turn === this.asked && !this.stopped);
    Promise.all([get(LAND), get(LIGHTS)]).then(([day, night]) => {
      if (turn !== this.asked || this.stopped) { day.dispose(); night.dispose(); return; }
      for (const t of [day, night]) { t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; }
      this.uniforms.nearDay.value = day; this.uniforms.nearNight.value = night; this.close = 1;
      this.uniforms.box.value.set((box[0] + 180) / 360, (box[1] + 90) / 180, (box[2] - box[0]) / 360, (box[3] - box[1]) / 180);
      const p = toPlace(this.flight?.to ?? this.camera.position);
      if (Math.abs(p.lat - lat) < 1 && Math.abs(p.lon - lon) < 1) this.down(lat, lon, 1.085);
      this.touch();
    }, () => {}); // Without a connection the globe's own picture stays.
  }
  private down(lat: number, lon: number, d: number) { this.fly(lat, lon, d / this.fit); if (this.flight) this.flight.ms = 1900; }
  /** Names the largest cities in view once the globe is close enough to read them. */
  private nameTowns(now: number) {
    const d = this.camera.position.length();
    if (!this.dots || now - this.named < 160 || this.namedFrom.distanceTo(this.camera.position) < 0.012 * (d - 1)) return;
    this.named = now; this.namedFrom.copy(this.camera.position);
    for (const t of this.towns) t.el.remove();
    this.towns = [];
    if (d > 2.3) return;
    const dir = this.camera.position.clone().normalize(), w = this.box.clientWidth, h = this.box.clientHeight, taken: [number, number, number][] = this.pins.map((p) => { const v = p.at.clone().project(this.camera); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h, 20 + p.pin.text.length * 8]; });
    for (let i = 0; i < this.dots.list.length && this.towns.length < (w < 700 ? 12 : 26); i++) {
      const a = this.dots.at[i]; if (d > 1.4 && this.dots.list[i].small) break; if (a.dot(dir) < 1 / d + 0.02 * (d - 1)) continue;
      const v = a.clone().project(this.camera); if (Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.96) continue;
      const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, half = 10 + this.dots.list[i].name.length * 3.6;
      if (taken.some((t) => Math.abs(t[1] - y) < 22 && Math.abs(t[0] - x) < t[2] + half)) continue;
      taken.push([x, y, half]);
      const el = document.createElement('div'); el.className = 'town'; el.textContent = this.dots.list[i].name; this.labels.append(el); this.towns.push({ el, at: a });
    }
  }
  private size() {
    const w = Math.max(1, this.box.clientWidth), h = Math.max(1, this.box.clientHeight);
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, this.shift.x, this.shift.y, w, h);
    this.touch();
  }
  /** Fits the globe into the space the panels leave free, given the pixels they cover on each side. */
  frameIn(left: number, right: number, top: number, bottom: number) {
    const w = this.box.clientWidth, h = this.box.clientHeight, r = 0.47 * Math.min(w - left - right, h - top - bottom);
    this.shift = { x: -(left - right) / 2, y: -(top - bottom) / 2 };
    this.fit = Math.min(8, 1 / Math.sin(Math.atan((Math.max(60, r) * Math.tan(19 * RAD)) / (h / 2))));
    if (!this.flight) this.camera.position.setLength(this.fit * this.closeness); else this.flight.to.setLength(this.fit * this.closeness);
    this.size();
  }
  touch() { this.dirty = true; }
  setTime(d: Date) { const o = overhead(d); this.uniforms.sun.value.copy(toVector(o.lat, o.lon)); this.touch(); }
  setLines(paint: Paint) { const c = document.createElement('canvas'); c.width = 4096; c.height = 2048; if (innerWidth < 800) { c.width = 2048; c.height = 1024; } paint(c.getContext('2d')!, c.width, c.height); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; this.uniforms.lines.value = t; this.touch(); }
  /** Repaints the data layer. Null shows the plain satellite view. */
  setData(paint: Paint | null) {
    this.layerTo = paint ? 1 : 0;
    if (paint) { const x = this.canvas2d.getContext('2d')!; x.clearRect(0, 0, this.canvas2d.width, this.canvas2d.height); paint(x, this.canvas2d.width, this.canvas2d.height); this.dataTexture.needsUpdate = true; }
    this.touch();
  }
  setPins(list: Pin[]) {
    for (const p of this.pins) p.el.remove();
    this.namedFrom.set(0, 0, 0);
    this.pins = list.map((pin) => { const el = document.createElement('div'), t = document.createElement('span'); el.className = pin.main ? 'pin here' : 'pin'; t.textContent = pin.text; el.append(t); this.labels.append(el); return { pin, el, at: toVector(pin.lat, pin.lon) }; });
    this.touch();
  }
  /** Turns to a place. A closeness of 1 shows the whole globe; smaller is nearer. */
  fly(lat: number, lon: number, closeness = 0.72) {
    this.idle = false; this.closeness = closeness;
    const to = toVector(lat, lon, Math.max(1.07, this.fit * closeness));
    if (this.calm) { this.camera.position.copy(to); this.controls.update(); this.touch(); return; }
    this.flight = { from: this.camera.position.clone(), to, start: performance.now(), ms: 1400 };
  }
  zoom(by: number) { this.idle = false; const d = THREE.MathUtils.clamp(1 + (this.camera.position.length() - 1) * by ** 1.4, 1.07, 9), p = toPlace(this.camera.position); this.fly(p.lat, p.lon, d / this.fit); if (this.flight) this.flight.ms = 350; }

  private loop = (t: number) => {
    if (this.stopped) return;
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.min(50, t - this.last); this.last = t;
    if (this.flight) {
      const f = this.flight, k = Math.min(1, (performance.now() - f.start) / f.ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      const a = f.from.clone().normalize(), b = f.to.clone().normalize(), turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), e);
      this.camera.position.copy(a.applyQuaternion(turn).multiplyScalar(THREE.MathUtils.lerp(f.from.length(), f.to.length(), e)));
      if (k >= 1) this.flight = null; this.dirty = true;
    } else if (this.idle) { this.camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.000035); this.dirty = true; }
    const far = this.camera.position.length(); this.controls.rotateSpeed = Math.min(0.22 * (far - 0.75), 0.25 * (far - 1)); this.controls.zoomSpeed = THREE.MathUtils.clamp(((far - 1) / far) * 1.4, 0.08, 1);
    this.controls.update();
    const l = this.uniforms.layer; if (Math.abs(l.value - this.layerTo) > 0.004) { l.value += (this.layerTo - l.value) * 0.14; this.dirty = true; } else l.value = this.layerTo;
    const near = this.close * (1 - THREE.MathUtils.smoothstep(far, 1.35, 1.9)), n = this.uniforms.near;
    if (Math.abs(n.value - near) > 0.004) { n.value += (near - n.value) * 0.12; this.dirty = true; }
    if (this.dots) { const u = this.dots.mesh.material.uniforms, show = Math.max(this.dotsShown, 1 - THREE.MathUtils.smoothstep(far, 1.5, 2.1)); u.dist.value = far; if (Math.abs(u.show.value - show) > 0.004) { u.show.value += (show - u.show.value) * 0.14; this.dirty = true; } }
    if (!this.dirty) return;
    this.nameTowns(t);
    this.dirty = false; this.renderer.render(this.scene, this.camera);
    const w = this.box.clientWidth, h = this.box.clientHeight;
    for (const c of this.towns) { const v = c.at.clone().project(this.camera); c.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`; }
    const taken: [number, number, number][] = [];
    for (const p of this.pins) {
      const front = p.at.dot(this.camera.position) > 1 + Math.min(0.02, 0.1 * (far - 1)), v = p.at.clone().project(this.camera);
      p.el.style.visibility = front ? 'visible' : 'hidden'; const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, half = 6 + p.pin.text.length * 4;
      p.el.style.transform = `translate(${x}px, ${y}px)`;
      // Where names would overlap, keep the first and leave a dot for the rest.
      const clash = front && taken.some((t) => Math.abs(t[1] - y) < 19 && Math.abs(t[0] - x) < t[2] + half);
      p.el.classList.toggle('mute', clash); p.el.style.zIndex = p.pin.main ? '3' : clash ? '0' : '2'; if (front && !clash) taken.push([x, y, half]);
    }
  };
  stop() { this.stopped = true; cancelAnimationFrame(this.frame); this.watch.disconnect(); this.controls.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
