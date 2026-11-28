"use client";
/**
 * The exhibition stage: one three.js scene whose every pose is a pure function of the scroll
 * coordinate (see choreo.ts). The page writes nothing per frame; the scene reads the scroll
 * MotionValue, eases toward it (critically damped, so fast scrolls glide instead of snapping),
 * and derives cameras, poses and the price explosion from that one number. Scrolling back up
 * therefore rebuilds every earlier state exactly.
 *
 * Pieces never fade (their materials are shared with the rest of the site); they travel in from
 * depth and scale out of the frame, and are hidden from the renderer once gone.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { MotionValue } from "motion/react";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import * as THREE from "three";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { ExplodedJewel, type StoryCursor } from "@/features/viewer/Explode";
import { Jewel } from "@/features/viewer/Jewel";
import { Fit } from "@/features/viewer/Stage";
import { blend, clamp01, coinWindow, MERGE, priceStepAt, smooth } from "./choreo";

export interface ScenePiece {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  /** For the collection chapter's labels. */
  name?: string;
  note?: string;
  price?: string;
  slug?: string;
}
export type PieceKey = "choker" | "halo" | "jhumka" | "kada" | "pendant" | "ruby" | "reward";

type V3 = [number, number, number];
interface Pose {
  p: V3;
  s: number;
  /** Extra tilt (x, z) so pieces in a group don't all face the same way. */
  t?: [number, number];
}
const OFF = (p: V3): Pose => ({ p, s: 0 });

/** Where each piece sits in each chapter's state. Hidden pieces wait just off their next mark. */
const POSES: Record<Exclude<PieceKey, "ruby" | "reward">, Pose[]> = {
  choker: [
    { p: [0, 0.05, 0], s: 1.35 },
    { p: [0.05, 0.42, -1.1], s: 1.02 },
    { p: [0, 0, 0], s: 1.35 },
    OFF([0, 0.9, -2.6]),
    OFF([0, 0.9, -2.6]),
  ],
  halo: [
    OFF([-2.2, -1.2, 1.2]),
    { p: [-1.05, -0.62, 0.35], s: 0.46, t: [0.25, 0.1] },
    OFF([-1.4, -0.8, -1.6]),
    OFF([-1.4, -0.8, -1.6]),
    OFF([-1.4, -0.8, -1.6]),
  ],
  jhumka: [
    OFF([2.3, 1.1, 0.6]),
    { p: [1.06, -0.12, 0.5], s: 0.48, t: [0, -0.12] },
    OFF([1.4, 0.4, -1.6]),
    OFF([1.4, 0.4, -1.6]),
    OFF([1.4, 0.4, -1.6]),
  ],
  kada: [
    OFF([0.8, -2.4, 1.6]),
    { p: [0.18, -0.95, 0.95], s: 0.5, t: [0.55, 0.15] },
    OFF([0.4, -1.2, -1.6]),
    OFF([0.4, -1.2, -1.6]),
    OFF([0.4, -1.2, -1.6]),
  ],
  pendant: [
    OFF([-1.9, 1.9, -0.6]),
    { p: [-1.0, 0.72, -0.35], s: 0.42 },
    OFF([-1.3, 1.1, -2]),
    OFF([-1.3, 1.1, -2]),
    OFF([-1.3, 1.1, -2]),
  ],
};
// Arrives and leaves through depth, close to centre, so it overlaps the piece it replaces.
const RUBY: Pose[] = [
  OFF([0, -0.7, -2.2]),
  OFF([0, -0.7, -2.2]),
  OFF([0, -0.7, -2.2]),
  { p: [-0.1, -0.02, 0], s: 1.12 },
  OFF([0, 0.9, -2.6]),
];
/** The piece the savings buy: it only grows in as the passbook is spent (see rewardGain). */
const REWARD: Pose[] = [
  OFF([0, 0, 0]),
  OFF([0, 0, 0]),
  OFF([0, 0, 0]),
  OFF([0, 0, 0]),
  { p: [0, 0.02, 0], s: 1.05, t: [0.3, 0] },
];

/** Camera per chapter state: position and look-at. Chapter 3 is the macro dolly. */
const CAMS: { pos: V3; look: V3 }[] = [
  { pos: [0, 0.3, 5.6], look: [0, 0, 0] },
  { pos: [0, 0.55, 6.4], look: [0, -0.05, 0] },
  { pos: [0.95, -0.12, 2.55], look: [0.4, -0.42, 0] },
  { pos: [0, 0.55, 5.4], look: [0, 0, 0] },
  { pos: [0, 0.7, 6.2], look: [0, -0.1, 0] },
];

const lerp3 = (a: V3, b: V3, t: number, out: THREE.Vector3) =>
  out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

/** The shared scroll coordinate, eased. One instance per scene; pieces read it every frame
 *  without re-rendering, and only the Director advances it. */
class Clock {
  c: number;
  /** 0..1 intro reveal after first paint. */
  reveal: number;
  constructor(c: number, revealed: boolean) {
    this.c = c;
    this.reveal = revealed ? 1 : 0;
  }
  advance(target: number, dt: number, reduced: boolean) {
    this.c = reduced ? target : THREE.MathUtils.damp(this.c, target, 7, Math.min(dt, 0.12));
    this.reveal = reduced ? 1 : Math.min(1, this.reveal + dt / 1.6);
  }
}

/** Visitor-driven turn, added on top of the scroll-driven spin: drag the stage to rotate every piece. */
const drag = { yaw: 0, pitch: 0, vel: 0, velPitch: 0, down: false, x: 0, y: 0 };

function Director({
  chapter,
  clock,
  reduced,
}: {
  chapter: MotionValue<number>;
  clock: Clock;
  reduced: boolean;
}) {
  const { camera, size } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const k = clock;
    if (!drag.down) {
      drag.yaw += drag.vel;
      drag.pitch += drag.velPitch;
      drag.vel = Math.abs(drag.vel) < 0.0002 ? 0 : drag.vel * 0.93;
      drag.velPitch = Math.abs(drag.velPitch) < 0.0002 ? 0 : drag.velPitch * 0.93;
    }
    k.advance(chapter.get(), dt, reduced);
    const [i, t] = blend(k.c);
    const A = CAMS[i]!;
    const B = CAMS[i + 1]!;
    lerp3(A.pos, B.pos, t, pos);
    lerp3(A.look, B.look, t, look);
    // Narrow stages pull back so the composition still fits across.
    const stageAspect = size.width / Math.max(1, size.height);
    const back = stageAspect < 1.05 ? Math.min(2.1, 1.05 / stageAspect) : 1;
    a.copy(pos).sub(look).multiplyScalar(back).add(look);
    // The opening reveal: a slow push in.
    const r = 1 - (1 - k.reveal) ** 3;
    b.copy(a)
      .sub(look)
      .multiplyScalar(1 + (1 - r) * 0.22)
      .add(look);
    camera.position.copy(b);
    camera.lookAt(look);
  });
  return null;
}

function Placed({
  pose,
  clock,
  spin = 1,
  children,
  sway = 0,
  gain,
}: {
  pose: Pose[];
  clock: Clock;
  spin?: number;
  sway?: number;
  gain?: (c: number) => number;
  children: ReactNode;
}) {
  const g = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame((st) => {
    const o = g.current;
    if (!o) return;
    const k = clock;
    const [i, t] = blend(k.c);
    const A = pose[i]!;
    const B = pose[i + 1]!;
    lerp3(A.p, B.p, t, v);
    const s = (A.s + (B.s - A.s) * t) * (gain ? gain(k.c) : 1);
    const tilt = [
      (A.t?.[0] ?? 0) * (1 - t) + (B.t?.[0] ?? 0) * t,
      (A.t?.[1] ?? 0) * (1 - t) + (B.t?.[1] ?? 0) * t,
    ];
    o.position.copy(v);
    o.scale.setScalar(Math.max(0.0001, s));
    o.visible = s > 0.002;
    // Turned by the scroll, not by a timer: stop scrolling and the piece stops too.
    o.rotation.set(
      tilt[0]! + drag.pitch,
      spin * k.c + drag.yaw + Math.sin(st.clock.elapsedTime * 0.35) * sway,
      tilt[1]!,
    );
  });
  return <group ref={g}>{children}</group>;
}

/**
 * Chapter 2: what each piece on the stage is. The label is ordinary DOM laid over the canvas
 * (no second React root inside the scene); an anchor in the scene projects its position to the
 * screen every frame and writes it straight onto the element. Shown only while the collection is
 * on stage.
 */
type LabelEls = MutableRefObject<Partial<Record<PieceKey, HTMLDivElement | null>>>;

function LabelAnchor({
  id,
  elsRef,
  clock,
  y,
}: {
  id: PieceKey;
  elsRef: LabelEls;
  clock: Clock;
  y: number;
}) {
  const anchor = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  const { camera, size } = useThree();
  useFrame(() => {
    const d = elsRef.current[id];
    const a = anchor.current;
    if (!d || !a) return;
    const o = a.parent?.visible === false ? 0 : 1 - smooth(0.12, 0.3, Math.abs(clock.c - 1.5));
    d.style.opacity = o.toFixed(3);
    d.style.visibility = o < 0.01 ? "hidden" : "visible";
    d.style.pointerEvents = o > 0.6 ? "auto" : "none";
    if (o < 0.01) return;
    a.getWorldPosition(v).project(camera);
    d.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, -50%)`;
  });
  return <group ref={anchor} position={[0, y, 0]} />;
}

function LabelCard({
  piece,
  set,
}: {
  piece: ScenePiece;
  set: (el: HTMLDivElement | null) => void;
}) {
  if (!piece.name) return null;
  return (
    <div
      ref={set}
      className="absolute top-0 left-0 w-44 text-center text-ivory will-change-transform"
      style={{ opacity: 0, visibility: "hidden" }}
    >
      <a href={piece.slug ? `/p/${piece.slug}` : "#"} tabIndex={-1} className="group block">
        <span className="block font-display text-[0.95rem] leading-tight whitespace-nowrap group-hover:text-champagne">
          {piece.name}
        </span>
        {piece.note ? (
          <span className="mt-0.5 block text-[0.6875rem] leading-snug text-ivory/55">
            {piece.note}
          </span>
        ) : null}
        {piece.price ? (
          <span className="num mt-1 block text-[0.6875rem] tracking-[0.08em] text-champagne">
            {piece.price}
          </span>
        ) : null}
      </a>
    </div>
  );
}

const LABELLED: [PieceKey, number][] = [
  ["halo", -1.25],
  ["jhumka", -1.3],
  ["kada", -1.6],
  ["pendant", 1.3],
];

function Hero({ piece, clock }: { piece: ScenePiece; clock: Clock }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const k = clock;
    const r = 1 - (1 - k.reveal) ** 3;
    // The choker swings gently with the scroll but always faces the visitor.
    o.rotation.y = Math.sin(k.c * 1.1) * 0.42 - (1 - r) * 0.6;
    o.position.y = -(1 - r) * 0.25;
  });
  return (
    <Placed pose={POSES.choker} clock={clock} spin={0}>
      <group ref={g}>
        <Fit deps={[piece.recipe]} radius={1}>
          <Jewel recipe={piece.recipe} purity={piece.purity} colour={piece.colour} />
        </Fit>
      </group>
    </Placed>
  );
}

function Ruby({ piece, clock }: { piece: ScenePiece; clock: Clock }) {
  const cursor = useRef<StoryCursor>({ step: "whole" });
  useFrame(() => {
    const l = clock.c - 3;
    cursor.current.step = l < -0.3 || l > 1.3 ? "whole" : priceStepAt(l);
  });
  return (
    <Placed pose={RUBY} clock={clock} spin={0.7}>
      <Fit deps={[piece.recipe]} radius={1}>
        <ExplodedJewel
          recipe={piece.recipe}
          purity={piece.purity}
          colour={piece.colour}
          cursor={cursor}
        />
      </Fit>
    </Placed>
  );
}

/** Chapter 5: one coin per instalment drops onto the passbook stack, then the stack is spent. */
function Coins({ coin, count, clock }: { coin: ScenePiece; count: number; clock: Clock }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const l = clock.c - 4;
    const merge = smooth(MERGE[0], MERGE[1], l);
    for (let k = 0; k < count; k++) {
      const o = refs.current[k];
      if (!o) continue;
      const [a, b] = coinWindow(k);
      const d = smooth(a, b, l); // 0 waiting above, 1 landed
      const restY = (k - (count - 1) / 2) * 0.085 - 0.1; // the stack is centred on the stage
      const y = 2.2 + (restY - 2.2) * d;
      // Spent: the stack gathers into the piece it buys.
      o.position.set(0, y + (0.05 - y) * merge, -0.2 * merge);
      const s = 0.34 * clamp01(d * 4) * (1 - merge);
      o.scale.setScalar(Math.max(0.0001, s));
      o.visible = s > 0.002;
      // Y last (order YXZ): lie the coin flat first, then turn it about the vertical.
      o.rotation.order = "YXZ";
      o.rotation.set(-Math.PI / 2 + 0.18 + (1 - d) * 1.1, k * 0.9 + (1 - d) * 2.4, 0);
    }
  });
  return (
    <group position={[0, 0, 0.2]}>
      {Array.from({ length: count }, (_, k) => (
        <group key={k} ref={(el) => void (refs.current[k] = el)} visible={false}>
          <Fit deps={[coin.recipe]} radius={1}>
            <Jewel recipe={coin.recipe} purity={coin.purity} quality="low" />
          </Fit>
        </group>
      ))}
    </group>
  );
}

function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#6f675c"]} />
      <Lightformer
        form="rect"
        intensity={3.2}
        position={[0, 4, 2]}
        scale={[8, 2, 1]}
        rotation-x={Math.PI / 2.4}
      />
      <Lightformer
        form="rect"
        intensity={2}
        position={[-4, 1, 1]}
        scale={[3, 6, 1]}
        rotation-y={Math.PI / 2}
      />
      <Lightformer
        form="rect"
        intensity={2.4}
        position={[4, 1.5, -1]}
        scale={[3, 6, 1]}
        rotation-y={-Math.PI / 2}
      />
      <Lightformer form="ring" intensity={4} position={[2, 3, 4]} scale={1.6} />
      <Lightformer
        form="rect"
        intensity={1.4}
        position={[0, -2.5, 2]}
        scale={[8, 2, 1]}
        rotation-x={-Math.PI / 2.6}
        color="#f6e7cc"
      />
      <Lightformer
        form="rect"
        intensity={1.6}
        position={[0, 1, -5]}
        scale={[10, 4, 1]}
        color="#fff8ee"
      />
    </Environment>
  );
}

/** In the last chapter the reward only appears as the passbook is spent on it. */
const rewardGain = (c: number) => smooth(MERGE[0] - 0.04, MERGE[1], c - 4);

export default function Scene({
  chapter,
  pieces,
  coin,
  coins,
  layout,
  reduced,
  onReady,
}: {
  chapter: MotionValue<number>;
  pieces: Record<PieceKey, ScenePiece>;
  coin: ScenePiece;
  coins: number;
  layout: "wide" | "tall";
  reduced: boolean;
  onReady?: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  // If the browser drops the WebGL context (GPU reset, too many tabs), rebuild the canvas instead of leaving the stage blank.
  const [epoch, setEpoch] = useState(0);
  const [clock] = useState(() => new Clock(chapter.get(), reduced));
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), {
      rootMargin: "200px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const lite = layout === "tall";
  const labels: LabelEls = useRef({});
  return (
    <div
      ref={host}
      className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
      aria-hidden
      onPointerDown={(e) => {
        drag.down = true;
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.vel = 0;
        drag.velPitch = 0;
      }}
      onPointerMove={(e) => {
        if (!drag.down) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.yaw += dx * 0.012;
        drag.vel = dx * 0.012;
        drag.pitch += dy * 0.012;
        drag.velPitch = dy * 0.012;
      }}
      onPointerUp={() => void (drag.down = false)}
      onPointerCancel={() => void (drag.down = false)}
      onPointerLeave={() => void (drag.down = false)}
    >
      <Canvas
        key={epoch}
        dpr={[1, lite ? 1.5 : 2]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0.3, 5.6], fov: 30, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setTimeout(() => setEpoch((n) => n + 1), 250);
          });
          onReady?.();
        }}
      >
        <Suspense fallback={null}>
          <Studio />
          <ambientLight intensity={0.25} />
          <directionalLight position={[3, 5, 4]} intensity={1.1} />
          <Director chapter={chapter} clock={clock} reduced={reduced} />
          <Hero piece={pieces.choker} clock={clock} />
          <Placed pose={POSES.halo} clock={clock} spin={0.9}>
            <Fit deps={[pieces.halo.recipe]} radius={1}>
              <Jewel
                recipe={pieces.halo.recipe}
                purity={pieces.halo.purity}
                colour={pieces.halo.colour}
                quality={lite ? "low" : "high"}
              />
            </Fit>
            <LabelAnchor id="halo" elsRef={labels} clock={clock} y={-1.25} />
          </Placed>
          <Placed pose={POSES.jhumka} clock={clock} spin={0.6}>
            <Fit deps={[pieces.jhumka.recipe]} radius={1}>
              <Jewel
                recipe={pieces.jhumka.recipe}
                purity={pieces.jhumka.purity}
                colour={pieces.jhumka.colour}
                quality="low"
              />
            </Fit>
            <LabelAnchor id="jhumka" elsRef={labels} clock={clock} y={-1.3} />
          </Placed>
          <Placed pose={POSES.kada} clock={clock} spin={0.8}>
            <Fit deps={[pieces.kada.recipe]} radius={1}>
              <Jewel
                recipe={pieces.kada.recipe}
                purity={pieces.kada.purity}
                colour={pieces.kada.colour}
                quality="low"
              />
            </Fit>
            <LabelAnchor id="kada" elsRef={labels} clock={clock} y={-1.6} />
          </Placed>
          <Placed pose={POSES.pendant} clock={clock} spin={0.5}>
            <Fit deps={[pieces.pendant.recipe]} radius={1}>
              <Jewel
                recipe={pieces.pendant.recipe}
                purity={pieces.pendant.purity}
                colour={pieces.pendant.colour}
                quality="low"
              />
            </Fit>
            <LabelAnchor id="pendant" elsRef={labels} clock={clock} y={1.3} />
          </Placed>
          <Ruby piece={pieces.ruby} clock={clock} />
          <Placed pose={REWARD} clock={clock} spin={0.8} gain={rewardGain}>
            <Fit deps={[pieces.reward.recipe]} radius={1}>
              <Jewel
                recipe={pieces.reward.recipe}
                purity={pieces.reward.purity}
                colour={pieces.reward.colour}
                quality="low"
              />
            </Fit>
          </Placed>
          <Coins coin={coin} count={coins} clock={clock} />
        </Suspense>
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {LABELLED.map(([key]) => (
          <LabelCard key={key} piece={pieces[key]} set={(el) => void (labels.current[key] = el)} />
        ))}
      </div>
    </div>
  );
}
