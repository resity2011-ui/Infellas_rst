import {
  AmbientLight, BoxGeometry, type BufferGeometry, Color, Curve, CurvePath, DirectionalLight, DynamicDrawUsage, Group, InstancedMesh, LineCurve3, Matrix4, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry,
  PMREMGenerator, Quaternion, Ray, Raycaster, Scene, SphereGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TALL } from "@/lib/art";

/** A quarter or half circle in the ground plane. */
class Arc extends Curve<Vector3> {
  constructor(private x: number, private y: number, private r: number, private from: number, private to: number) { super(); }
  getPoint(t: number, v = new Vector3()) {
    const a = this.from + (this.to - this.from) * t;
    return v.set(this.x + this.r * Math.cos(a), this.y + this.r * Math.sin(a), 0);
  }
}
/** A straight pipe that climbs over the one it crosses. */
class Bridge extends Curve<Vector3> {
  getPoint(t: number, v = new Vector3()) { return v.set(-0.5 + t, 0, 0.36 * Math.sin(Math.PI * t) ** 2); }
}

const COBALT = new Color("#233bd6"), GLOW = new Color("#19c3ba"), AMBER = new Color("#ffad24");
const PIPE = 0.165, HALF_PI = Math.PI / 2;

/** The softboxes the glaze reflects. */
function studio(renderer: WebGLRenderer) {
  const s = new Scene();
  s.background = new Color("#5a68b8");
  const box = (w: number, h: number, x: number, y: number, z: number, power: number, tint = "#ffffff") => {
    const m = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(9, 2.4, -6, 7, 6, 11); box(2, 9, 9, 2, 5, 5, "#fff2e6"); box(11, 1.2, 0, -9, 4, 3, "#dfe6ff");
  const gen = new PMREMGenerator(renderer);
  const map = gen.fromScene(s, 0.012);
  for (const mesh of s.children) {
    if (mesh instanceof Mesh) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  gen.dispose();
  return map;
}

const tube = (c: Curve<Vector3>, r: number, along: number, around: number) => new TubeGeometry(c, along, r, around);

/** The logo's exact outline, as pipes. One unit is one floor tile. */
function markPipes(u: number) {
  const p = (x: number, y: number) => new Vector3((x - 350) * u, (195 - y) * u, 0);
  const path = new CurvePath<Vector3>();
  const c1 = p(299.4, 290), c2 = p(425.3, 114);
  path.add(new LineCurve3(p(241, 166), p(241, 290)));
  path.add(new Arc(c1.x, c1.y, 58.4 * u, Math.PI, 2 * Math.PI));
  path.add(new LineCurve3(p(357.8, 290), p(357.8, 114)));
  path.add(new Arc(c2.x, c2.y, 67.5 * u, Math.PI, HALF_PI));
  path.add(new LineCurve3(p(425.3, 46.5), p(462, 46.5)));
  const r = 40.5 * u;
  const cap = (x: number, y: number) => { const g = new SphereGeometry(r, 40, 24); const v = p(x, y); g.translate(v.x, v.y, v.z); return g; };
  return {
    body: mergeGeometries([tube(path, r, 150, 40), tube(new LineCurve3(p(357.8, 194), p(456, 194)), r, 4, 40), cap(241, 166), cap(462, 46.5), cap(456, 194)])!,
    head: new SphereGeometry(44.5 * u, 56, 36), headAt: p(242, 51),
  };
}

export type Stage = {
  destroy: () => void;
  /** Sends a ripple through the pipes from under the logo. */
  wave: () => void;
  /** Lets a stage that was mounted `calm` start to sway and to follow the pointer. */
  wake: () => void;
};

/**
 * A floor of glazed pipes with the logo above it. Tiles turn a quarter under the pointer, so the paths keep finding new ways to connect.
 */
export function mountStage(canvas: HTMLCanvasElement, { calm = false, onReady, onSlow }: { calm?: boolean; onReady: () => void; onSlow: () => void }): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = new Color("#1628a4");
  const environment = studio(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.62;
  const camera = new PerspectiveCamera(33.4, 1, 1, 40);

  scene.add(new AmbientLight("#aab6ff", 0.5));
  const sun = new DirectionalLight("#ffffff", 2.6);
  sun.position.set(-6, 7, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8, near: 2, far: 28 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 5;
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(60, 40), new MeshStandardMaterial({ color: "#1628a4", roughness: 0.75 }));
  floor.position.z = -PIPE; floor.receiveShadow = true;
  scene.add(floor);

  // Tiles
  const nx = 25, ny = 15;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const tiles = Array.from({ length: nx * ny }, (_, i) => ({
    x: (i % nx) - (nx - 1) / 2, y: Math.floor(i / nx) - (ny - 1) / 2, bridge: rnd() < 0.13, a: Math.floor(rnd() * 4) * HALF_PI, goal: 0, glow: 0, slot: 0, moving: false,
  }));
  for (const t of tiles) t.goal = t.a;
  const glaze = () => new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  const pair = mergeGeometries([tube(new Arc(-0.5, -0.5, 0.5, 0, HALF_PI), PIPE, 14, 14), tube(new Arc(0.5, 0.5, 0.5, Math.PI, 1.5 * Math.PI), PIPE, 14, 14)])!;
  const cross = mergeGeometries([tube(new LineCurve3(new Vector3(0, -0.5, 0), new Vector3(0, 0.5, 0)), PIPE, 1, 14), tube(new Bridge(), PIPE, 18, 14)])!;
  const mesh = (g: BufferGeometry, n: number) => {
    const m = new InstancedMesh(g, glaze(), n);
    m.instanceMatrix.setUsage(DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
    return m;
  };
  const pairs = mesh(pair, tiles.filter((t) => !t.bridge).length), crosses = mesh(cross, tiles.filter((t) => t.bridge).length);
  let np = 0, nc = 0;
  for (const t of tiles) t.slot = t.bridge ? nc++ : np++;
  const dummy = new Object3D(), tint = new Color();
  const place = (t: (typeof tiles)[number]) => {
    const left = t.goal - t.a;
    dummy.position.set(t.x, t.y, Math.sin(Math.min(1, Math.abs(left) / HALF_PI) * Math.PI) * 0.22);
    dummy.rotation.z = t.a;
    dummy.updateMatrix();
    const m = t.bridge ? crosses : pairs;
    m.setMatrixAt(t.slot, dummy.matrix);
    m.setColorAt(t.slot, tint.copy(COBALT).lerp(GLOW, t.glow));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };
  tiles.forEach(place);
  const turn = (t: (typeof tiles)[number] | undefined, glow = 1) => {
    if (!t || Math.abs(t.goal - t.a) > 0.05) return;
    t.goal += HALF_PI; t.glow = Math.max(t.glow, glow); t.moving = true;
  };

  // Logo
  const logo = new Group(), u = 0.0094;
  const { body, head, headAt } = markPipes(u);
  const porcelain = new MeshPhysicalMaterial({ color: "#f1f3ff", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03 });
  const bodyMesh = new Mesh(body, porcelain);
  const headMesh = new Mesh(head, new MeshPhysicalMaterial({ color: AMBER, emissive: "#c65300", emissiveIntensity: .38, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03 }));
  headMesh.position.copy(headAt);
  for (const m of [bodyMesh, headMesh]) { m.castShadow = m.receiveShadow = true; logo.add(m); }
  scene.add(logo);

  // Framing: the logo sits on the right of a wide screen and at the bottom of a tall one.
  // Drawn at the screen's own sharpness while the machine keeps up; see `paced`.
  const FINE = 4_200_000, PLAIN = 2_200_000;
  let sharp = 2, pixels = FINE;
  const frame = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, sharp, Math.sqrt(pixels / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tall = matchMedia(TALL).matches; // The places are the same as in opening.css.
    camera.fov = tall ? 40 : 33.4;
    const halfW = Math.tan((camera.fov * Math.PI) / 360) * 11.1 * camera.aspect;
    logo.position.set(tall ? 0 : Math.min(halfW * 0.5, 5), tall ? -2 : 0.12, 0.72);
    logo.scale.setScalar(tall ? 0.86 : Math.min(1.12, 0.62 + halfW * 0.08));
    camera.position.set(0, -3.4, 10.6);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  frame();

  // Pointer
  const pointer = new Vector2(9, 9), ray = new Raycaster(), ground = new Plane(new Vector3(0, 0, 1), 0), at = new Vector3();
  const area = canvas.closest("section") ?? canvas;
  const offset = new Vector2(), velocity = new Vector2(), pull = new Vector2(), center = new Vector2();
  const home = new Vector3(), dotPlane = new Plane(new Vector3(0, 0, 1)), hit = new Vector3();
  let inside = false, lastTile = -1, held: number | null = null;
  // The logo can be taken and turned a little in any direction, the way something solid gives in the hand:
  // easily at first, then less and less. Let go, it springs back to face the front.
  // `turned` is how far it is from its resting pose around the screen's X and Y axes, `whirl` how fast it moves.
  const LIMIT = (35 * Math.PI) / 180;
  const turned = new Vector2(), whirl = new Vector2(), drag = new Vector2(), before = new Vector2();
  const spin = new Quaternion(), axis = new Vector3(), local = new Ray(), inverse = new Matrix4();
  /** How far the logo gives for a pull of this size. It nears the limit and never reaches it. */
  const give = (pulled: Vector2, to: Vector2) => to.copy(pulled).setLength(LIMIT * Math.tanh(pulled.length() / LIMIT));
  let grab: { x: number; y: number; time: number; since: number; touch: boolean; body: boolean; turning: boolean } | null = null;
  let landing = false, lift = 0;
  body.computeBoundingBox();
  const bounds = body.boundingBox!;
  const half = { x: Math.max(-bounds.min.x, bounds.max.x), y: Math.max(-bounds.min.y, headAt.y + 44.5 * u), z: bounds.max.z };
  // The gaps between the letters count as the logo too: a finger should not have to hit the pipe.
  const overLogo = () => local.copy(ray.ray).applyMatrix4(inverse.copy(logo.matrixWorld).invert()).intersectsBox(bounds);
  const hold = (e: PointerEvent) => {
    held = e.pointerId;
    area.setPointerCapture(held);
    area.style.cursor = "grabbing";
  };
  const reset = () => {
    held = null;
    grab = null;
    inside = false;
    pull.set(0, 0);
    area.style.removeProperty("cursor");
  };
  const move = (e: PointerEvent) => {
    if (!shown || document.hidden || !e.isPrimary) return;
    const r = canvas.getBoundingClientRect();
    inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside && held === null) { reset(); return; }
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera);
    if (grab) {
      if (e.pointerId !== held) return;
      // A finger starts turning in `swipe`, once it is clear that the page is not being scrolled.
      if (!grab.turning && !grab.touch && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 4) grab.turning = landing = true;
      if (!grab.turning) return;
      const k = (1.6 * LIMIT) / Math.min(420, Math.max(240, r.width * 0.3)), dt = Math.max(0.008, (e.timeStamp - grab.time) / 1000);
      before.copy(turned);
      drag.x += (e.clientY - grab.y) * k; drag.y += (e.clientX - grab.x) * k;
      give(drag, turned);
      whirl.lerp(before.sub(turned).divideScalar(-dt), 0.5);
      Object.assign(grab, { x: e.clientX, y: e.clientY, time: e.timeStamp });
      return;
    }
    // Project onto the dot's resting plane, independent of the current spring offset.
    home.copy(headAt).applyMatrix4(logo.matrixWorld);
    dotPlane.constant = -home.z;
    if (ray.ray.intersectPlane(dotPlane, hit)) {
      logo.worldToLocal(hit).sub(headAt);
      pull.set(hit.x, hit.y);
      const distance = pull.length();
      if (held !== null) {
        pull.clampLength(0, .88);
        pull.y = Math.max(-.17, pull.y - .09);
        return;
      }
      if (distance < .58 || (inside && overLogo())) area.style.cursor = "grab";
      else area.style.removeProperty("cursor");
      pull.multiplyScalar(turned.length() < .3 ? .21 * Math.max(0, 1 - distance / 1.8) : 0);
    }
    if (!ray.ray.intersectPlane(ground, at)) return;
    const i = Math.round(at.x + (nx - 1) / 2), j = Math.round(at.y + (ny - 1) / 2);
    const k = i >= 0 && i < nx && j >= 0 && j < ny ? j * nx + i : -1;
    if (k !== lastTile) { lastTile = k; turn(tiles[k]); }
  };
  // Keep the ripple on the scene clock so pausing also freezes pending tiles.
  const ripples = new Map<(typeof tiles)[number], { due: number; glow: number }>();
  const ripple = (x: number, y: number, radius: number, power: number) => {
    for (const tile of tiles) {
      const distance = Math.hypot(tile.x - x, tile.y - y);
      if (distance > radius) continue;
      ripples.set(tile, { due: clock + distance * .115, glow: power * (1 - distance / (radius + 1)) });
    }
  };
  const press = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || held !== null || !shown || (e.target instanceof Element && e.target.closest("button,a"))) return;
    move(e);
    if (!inside) return;
    ray.setFromCamera(pointer, camera);
    const onDot = ray.intersectObject(headMesh).length > 0;
    if (onDot && turned.length() < .3) {
      hold(e);
      pull.set(0, -.13);
      return;
    }
    const onBody = onDot || ray.intersectObject(bodyMesh).length > 0;
    if (!onBody && !overLogo()) { ripple(at.x, at.y, 2.1, 1); return; }
    hold(e);
    pull.set(0, 0);
    whirl.set(0, 0);
    // Caught on its way back, it carries on from where it is.
    const share = Math.min(.98, turned.length() / LIMIT);
    drag.copy(turned).setLength(LIMIT * Math.atanh(share));
    grab = { x: e.clientX, y: e.clientY, time: e.timeStamp, since: e.timeStamp, touch: e.pointerType === "touch", body: onBody, turning: false };
  };
  // On a touch screen a quick swipe up or down still scrolls the page. A sideways swipe turns the logo,
  // and so does any direction after a short hold.
  const swipe = (e: TouchEvent) => {
    if (held === null) return;
    if (e.touches.length > 1) { reset(); return; }
    // The dot is small enough to follow the finger at once.
    if (!grab) { if (e.cancelable) e.preventDefault(); return; }
    const { clientX, clientY } = e.touches[0];
    if (!grab.turning) {
      if (!e.cancelable || (e.timeStamp - grab.since < 180 && Math.abs(clientX - grab.x) <= Math.abs(clientY - grab.y))) return;
      Object.assign(grab, { x: clientX, y: clientY, time: e.timeStamp, turning: true });
      landing = true;
    }
    if (e.cancelable) e.preventDefault();
  };

  const release = (event: PointerEvent) => {
    if (held !== event.pointerId) return;
    const taken = grab;
    // Held still before letting go, it does not swing on.
    if (taken && event.timeStamp - taken.time > 90) whirl.set(0, 0);
    reset();
    if (event.type !== "pointerup" || taken?.turning) return;
    if (taken) {
      // A tap keeps its bounce and its ripple.
      if (taken.body) { velocity.y = 9; ripple(logo.position.x, logo.position.y, 4, 1); }
      else ripple(at.x, at.y, 2.1, 1);
      return;
    }
    velocity.set(-offset.x * 7, 9 - offset.y * 8);
    ripple(home.x, home.y, 4.5, 1);
  };

  // Loop: runs only while the stage is on screen.
  let raf = 0, last = 0, clock = 0, idle = 0, shown = true, first = true;
  let nextWave = 4;
  const lean = new Vector2();
  // While calm, the logo stands exactly where opening.css puts it.
  let awake = calm ? 0 : 1;
  // A machine that cannot keep up gets fewer pixels first, and the still picture if that is not enough.
  // Warm up shaders, then require sustained slow frames before degrading quality.
  let frames = 0, spent = 0, slowWindows = 0, stalls = 0;
  const paced = (ms: number) => {
    // A software renderer can take seconds per frame. Avoid a long stall there.
    stalls = ms > 200 ? stalls + 1 : 0;
    if (stalls >= 4) return false;
    if (++frames <= 8) return true;
    spent += Math.min(ms, 150);
    if (frames < 32) return true;
    const mean = spent / 24;
    frames = 8;
    spent = 0;
    if (mean < (pixels === FINE ? 21 : 36)) { slowWindows = 0; return true; }
    if (pixels === FINE) {
      pixels = PLAIN; sharp = 1.5;
      frame();
      return true;
    }
    if (sharp > .75) {
      sharp = Math.max(.75, Math.min(sharp, renderer.getPixelRatio()) * .75);
      frame();
      return true;
    }
    slowWindows = mean > 72 ? slowWindows + 1 : 0;
    return slowWindows < 2;
  };
  const draw = (now: number) => {
    if (last && !paced(now - last)) { raf = 0; onSlow(); return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now; clock += dt; idle -= dt;
    if (clock >= nextWave) {
      nextWave = clock + 12;
      if (!ripples.size) ripple(logo.position.x, logo.position.y, 3.6, .65);
    }
    for (const [tile, pulse] of ripples) {
      if (pulse.due > clock) continue;
      turn(tile, pulse.glow);
      ripples.delete(tile);
    }
    if (idle < 0) { idle = 0.55; const v = tiles[Math.floor(Math.random() * tiles.length)]; turn(v, 0.35); }
    for (const t of tiles) {
      if (!t.moving) continue;
      const left = t.goal - t.a;
      t.a += left * (1 - Math.exp(-dt * 9));
      t.glow = Math.max(0, t.glow - dt * 0.32);
      if (Math.abs(left) < 0.002) t.a = t.goal;
      if (t.a === t.goal && t.glow === 0) { t.a = t.goal %= Math.PI * 2; t.moving = false; }
      place(t);
    }
    // Small substeps keep the damped spring stable on slower screens.
    const steps = Math.ceil(dt * 120);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      velocity.addScaledVector(pull, 190 * h).addScaledVector(offset, -190 * h);
      velocity.multiplyScalar(Math.exp(-(held === null || grab ? 8 : 21) * h));
      offset.addScaledVector(velocity, h);
      if (offset.y < -.18) { offset.y = -.18; velocity.y = Math.abs(velocity.y) * .55; }
      if (grab) continue;
      whirl.addScaledVector(turned, -26 * h).multiplyScalar(Math.exp(-6 * h));
      turned.addScaledVector(whirl, h).clampLength(0, LIMIT);
    }
    const angle = turned.length();
    spin.setFromAxisAngle(angle ? axis.set(turned.x / angle, turned.y / angle, 0) : axis.set(1, 0, 0), angle);
    if (landing && !grab && angle < .08) { landing = false; ripple(logo.position.x, logo.position.y, 3.8, .8); }
    const stretch = Math.min(.1, velocity.length() * .012) + Math.min(0, offset.y) * .45;
    headMesh.scale.set(1 - stretch * .5, 1 + stretch, 1 - stretch * .5);
    if (!calm) awake = Math.min(1, awake + dt * 0.7);
    lean.lerp(inside && !grab && !calm ? pointer : center, 1 - Math.exp(-dt * 4));
    logo.rotation.set(-lean.y * 0.2 + Math.sin(clock * 0.7) * 0.03 * awake, lean.x * 0.26 + Math.sin(clock * 0.5) * 0.04 * awake, Math.sin(clock * 0.4) * 0.015 * awake);
    logo.quaternion.premultiply(spin);
    // Turned on its side the logo is deep: raise it so that it never sinks into the floor.
    const { x: a, y: b, z: c, w: d } = spin;
    const depth = Math.abs(2 * (a * c - b * d)) * half.x + Math.abs(2 * (b * c + a * d)) * half.y + Math.abs(1 - 2 * (a * a + b * b)) * half.z;
    const raised = Math.max(0, depth - half.z) * logo.scale.x + (grab && performance.now() - grab.since > 180 ? 0.14 : 0);
    lift += (raised - lift) * (1 - Math.exp(-dt * (raised > lift ? 30 : 9)));
    logo.position.z = 0.78 + lift + Math.sin(clock * 0.9) * 0.07 * awake;
    headMesh.position.set(headAt.x + offset.x, headAt.y + offset.y, headAt.z + offset.length() * .25);
    camera.position.x = lean.x * 0.35; camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    if (first) { first = false; onReady(); }
    raf = requestAnimationFrame(draw);
  };
  const run = () => { cancelAnimationFrame(raf); raf = 0; if (shown && !document.hidden) { last = 0; frames = spent = slowWindows = stalls = 0; raf = requestAnimationFrame(draw); } };
  const seen = new IntersectionObserver(([e]) => { shown = e.isIntersecting; run(); });
  seen.observe(canvas);
  const sized = new ResizeObserver(frame);
  sized.observe(canvas);
  document.addEventListener("visibilitychange", run);
  addEventListener("pointermove", move, { passive: true });
  area.addEventListener("touchmove", swipe, { passive: false });
  const releaseEvents = ["pointerup", "pointercancel", "lostpointercapture"] as const;
  for (const type of releaseEvents) area.addEventListener(type, release);
  window.addEventListener("blur", reset);
  area.addEventListener("pointerdown", press as EventListener);

  return {
    wave() { ripple(logo.position.x, logo.position.y, 6, 1); },
    wake() { calm = false; },
    destroy() {
      reset();
      for (const type of releaseEvents) area.removeEventListener(type, release);
      window.removeEventListener("blur", reset);
      cancelAnimationFrame(raf); seen.disconnect(); sized.disconnect();
      document.removeEventListener("visibilitychange", run);
      area.removeEventListener("touchmove", swipe);
      removeEventListener("pointermove", move); area.removeEventListener("pointerdown", press as EventListener);
      scene.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
      environment.dispose(); sun.shadow.dispose(); renderer.dispose();
    },
  };
}
