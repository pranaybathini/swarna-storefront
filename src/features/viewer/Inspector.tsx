"use client";
/**
 * The inspector: turn the piece, zoom in, and tap the white dots to learn what each part is.
 *
 * Dots are placed after the model mounts, by material role (metal, chain links, main stone,
 * accent stones, pearls, beads): for each part, the point most facing the visitor. They ride with
 * the piece as it turns and dim when their part swings round to the back.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
} from "react";
import { Minus, Pause, Play, Plus, RotateCcw, Sparkle } from "lucide-react";
import * as THREE from "three";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { cn } from "@/lib/cn";
import { Jewel } from "./Jewel";
import type { HotspotRole, PartNote } from "./parts";
import { Fit, Studio } from "./Stage";
import { useReducedMotion } from "./useReducedMotion";

type OrbitImpl = ComponentRef<typeof OrbitControls>;

const HOME: [number, number, number] = [0, 0.35, 4.6];
const MIN = 1.9;
const MAX = 7;
const ORDER: HotspotRole[] = ["gem", "melee", "pearl", "bead", "chain", "metal"];

interface Spot {
  role: HotspotRole;
  pos: THREE.Vector3;
}

/** Find one anchor per part: the candidate point that best faces the default camera, kept apart from the others. */
function findSpots(root: THREE.Object3D): Spot[] {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const pts = new Map<HotspotRole, THREE.Vector3[]>();
  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const add = (role: HotspotRole, p: THREE.Vector3) => {
    const list = pts.get(role) ?? [];
    list.push(p);
    pts.set(role, list);
    box.expandByPoint(p);
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
      THREE.Material | undefined;
    const role: HotspotRole =
      mesh.geometry.userData.role === "link"
        ? "chain"
        : ((mat?.userData.role as HotspotRole | undefined) ?? "metal");
    const inst = mesh as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, m);
        add(
          role,
          v.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv).clone(),
        );
      }
    } else {
      const pos = mesh.geometry.getAttribute("position");
      if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 400));
      for (let i = 0; i < pos.count; i += step)
        add(
          role,
          v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv).clone(),
        );
    }
  });
  const R = box.getBoundingSphere(new THREE.Sphere()).radius || 1;
  const out: Spot[] = [];
  for (const role of ORDER) {
    const list = pts.get(role);
    if (!list?.length) continue;
    let best: THREE.Vector3 | null = null;
    let bestScore = -Infinity;
    for (const p of list) {
      let score = p.z + 0.25 * p.y;
      for (const o of out) {
        const d = o.pos.distanceTo(p);
        if (d < R * 0.45) score -= (R * 0.45 - d) * 6;
      }
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) out.push({ role, pos: best });
  }
  return out;
}

type DotEls = MutableRefObject<Partial<Record<HotspotRole, HTMLDivElement | null>>>;

/** In the scene: one anchor per part. Each frame it projects to the screen and moves its DOM dot. */
function Anchor({
  spot,
  elsRef,
  centerRef,
}: {
  spot: Spot;
  elsRef: DotEls;
  centerRef: RefObject<THREE.Vector3>;
}) {
  const anchor = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const w = useMemo(() => new THREE.Vector3(), []);
  const c = useMemo(() => new THREE.Vector3(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const a = anchor.current;
    const d = elsRef.current[spot.role];
    if (!a || !d) return;
    a.getWorldPosition(w);
    c.copy(centerRef.current ?? new THREE.Vector3());
    a.parent?.localToWorld(c);
    // Behind the piece: farther from the camera than the piece's centre (with a little slack).
    d.dataset.back =
      w.distanceTo(camera.position) > c.distanceTo(camera.position) + 0.3 ? "1" : "0";
    p.copy(w).project(camera);
    d.style.transform = `translate3d(${((p.x + 1) / 2) * size.width}px, ${((1 - p.y) / 2) * size.height}px, 0)`;
  });
  return <group ref={anchor} position={spot.pos} />;
}

/** Outside the scene: the dot and its card, ordinary DOM. */
function Dot({
  role,
  n,
  note,
  open,
  onToggle,
  show,
  set,
}: {
  role: HotspotRole;
  n: number;
  note: PartNote;
  open: boolean;
  onToggle: () => void;
  show: boolean;
  set: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div
      ref={set}
      className={cn("hotspot absolute top-0 left-0", !show && "hotspot-hidden")}
      data-open={open ? "1" : "0"}
      data-role={role}
      style={{ zIndex: open ? 3 : 2 }}
    >
      <div className="hotspot-inner">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={`${note.title}: show details`}
          className="hotspot-dot"
          style={{ animationDelay: `${n * 120}ms` }}
        />
        {open ? (
          <div role="dialog" aria-label={note.title} className="hotspot-card">
            <p className="font-display text-lg leading-tight">{note.title}</p>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted">{note.body}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Smooth zoom and reset, driven from the buttons outside the canvas. */
interface RigApi {
  zoom: (f: number) => void;
  reset: () => void;
}
function Rig({
  apiRef,
  controlsRef,
}: {
  apiRef: RefObject<RigApi | null>;
  controlsRef: RefObject<OrbitImpl | null>;
}) {
  const { camera, invalidate } = useThree();
  const want = useRef<number | null>(null);
  const home = useRef<THREE.Vector3 | null>(null);
  useEffect(() => {
    apiRef.current = {
      zoom: (f) => {
        const t = controlsRef.current?.target ?? new THREE.Vector3();
        want.current = THREE.MathUtils.clamp(camera.position.distanceTo(t) * f, MIN, MAX);
        invalidate();
      },
      reset: () => {
        home.current = new THREE.Vector3(...HOME);
        want.current = null;
        invalidate();
      },
    };
  }, [apiRef, camera, controlsRef, invalidate]);
  useFrame((_, dt) => {
    const c = controlsRef.current;
    if (!c) return;
    if (want.current !== null) {
      const d = camera.position.distanceTo(c.target);
      const nd = THREE.MathUtils.damp(d, want.current, 9, dt);
      camera.position.sub(c.target).setLength(nd).add(c.target);
      if (Math.abs(nd - want.current) < 0.005) want.current = null;
      c.update();
    }
    if (home.current) {
      camera.position.lerp(home.current, 1 - Math.exp(-8 * dt));
      c.target.lerp(new THREE.Vector3(), 1 - Math.exp(-8 * dt));
      if (camera.position.distanceTo(home.current) < 0.01) home.current = null;
      c.update();
    }
  });
  return null;
}

function Turntable({ children, spin }: { children: ReactNode; spin: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current && spin) g.current.rotation.y += dt * 0.3;
  });
  return <group ref={g}>{children}</group>;
}

function Model({
  recipe,
  purity,
  colour,
  elsRef,
  onSpots,
}: {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  elsRef: DotEls;
  onSpots: (s: Spot[]) => void;
}) {
  const wrap = useRef<THREE.Group>(null);
  const center = useRef(new THREE.Vector3());
  const [spots, setSpots] = useState<Spot[]>([]);
  useEffect(() => {
    // After Jewel's layout effects have written its instance matrices.
    const id = requestAnimationFrame(() => {
      if (!wrap.current) return;
      const found = findSpots(wrap.current);
      const b = new THREE.Box3().setFromObject(wrap.current, true);
      center.current = wrap.current.worldToLocal(b.getCenter(new THREE.Vector3()));
      setSpots(found);
      onSpots(found);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe, purity, colour]);
  return (
    <Fit deps={[recipe, purity, colour]} radius={1.05}>
      <group ref={wrap}>
        <Jewel recipe={recipe} purity={purity} colour={colour} />
      </group>
      {spots.map((sp) => (
        <Anchor key={sp.role} spot={sp} elsRef={elsRef} centerRef={center} />
      ))}
    </Fit>
  );
}

export function Inspector({
  recipe,
  purity,
  colour,
  label,
  notes,
  className,
}: {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  label: string;
  notes: Record<HotspotRole, PartNote>;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [spin, setSpin] = useState(true);
  const [show, setShow] = useState(true);
  const [open, setOpen] = useState<HotspotRole | null>(null);
  const controls = useRef<OrbitImpl | null>(null);
  const api = useRef<RigApi | null>(null);
  const els: DotEls = useRef({});
  const [roles, setRoles] = useState<HotspotRole[]>([]);
  const turning = spin && !open && !reduced;
  const btn =
    "grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-ink/10 disabled:opacity-40";

  return (
    <div className={cn("relative", className)}>
      <div className="absolute inset-0" role="img" aria-label={label}>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: HOME, fov: 32, near: 0.1, far: 50 }}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onPointerMissed={() => setOpen(null)}
        >
          <Suspense fallback={null}>
            <Studio />
            <ambientLight intensity={0.25} />
            <directionalLight position={[3, 5, 4]} intensity={1.1} />
            <Turntable spin={turning}>
              <Model
                recipe={recipe}
                purity={purity}
                colour={colour}
                elsRef={els}
                onSpots={(found) => setRoles(found.map((f) => f.role))}
              />
            </Turntable>
            <ContactShadows
              position={[0, -1.3, 0]}
              opacity={0.3}
              scale={6}
              blur={2.6}
              far={2.2}
              resolution={512}
              color="#1a1612"
            />
          </Suspense>
          <OrbitControls
            ref={controls}
            makeDefault
            enablePan={false}
            enableZoom
            minDistance={MIN}
            maxDistance={MAX}
            enableDamping
            dampingFactor={0.08}
            onStart={() => setSpin(false)}
          />
          <Rig apiRef={api} controlsRef={controls} />
        </Canvas>
      </div>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {roles.map((r, i) => (
          <Dot
            key={r}
            role={r}
            n={i}
            note={notes[r]}
            show={show}
            open={open === r}
            onToggle={() => setOpen(open === r ? null : r)}
            set={(el) => void (els.current[r] = el)}
          />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
        <p className="pointer-events-none hidden max-w-[22ch] text-xs text-muted sm:block">
          Drag to turn · pinch or scroll to zoom · tap a dot
        </p>
        <div
          role="toolbar"
          aria-label="3D controls"
          className="pointer-events-auto ml-auto flex items-center gap-0.5 rounded-full border border-hairline bg-bg/85 p-1 shadow-soft backdrop-blur-md"
        >
          <button className={btn} onClick={() => api.current?.zoom(0.75)} aria-label="Zoom in">
            <Plus className="size-4" />
          </button>
          <button className={btn} onClick={() => api.current?.zoom(1.33)} aria-label="Zoom out">
            <Minus className="size-4" />
          </button>
          <span aria-hidden className="mx-0.5 h-5 w-px bg-hairline-strong" />
          <button
            className={btn}
            onClick={() => setSpin((s) => !s)}
            aria-pressed={spin}
            aria-label={spin ? "Stop turning" : "Turn slowly"}
          >
            {spin ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
          <button
            className={btn}
            onClick={() => (api.current?.reset(), setOpen(null))}
            aria-label="Reset view"
          >
            <RotateCcw className="size-4" />
          </button>
          <span aria-hidden className="mx-0.5 h-5 w-px bg-hairline-strong" />
          <button
            className={cn(
              "flex h-10 items-center gap-1.5 rounded-full px-3 text-sm transition-colors",
              show ? "bg-ink text-bg" : "hover:bg-ink/10",
            )}
            onClick={() => (setShow((s) => !s), setOpen(null))}
            aria-pressed={show}
          >
            <Sparkle className="size-3.5" /> Parts
          </button>
        </div>
      </div>
    </div>
  );
}
