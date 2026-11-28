"use client";
/**
 * The studio: soft-box reflections (no HDR download — the environment is built from
 * Lightformers, so it works offline and under a strict CSP), a contact shadow, and gentle
 * auto-rotation. Rendering pauses when the canvas is offscreen.
 */
import { cn } from "@/lib/cn";
import type { MutableRefObject } from "react";
import { stepTurn, type Turn } from "./turn";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  useSyncExternalStore,
} from "react";
import * as THREE from "three";

/** Scale and centre children so their bounding sphere has radius `radius`. */
export function Fit({
  children,
  radius = 1.15,
  deps,
}: {
  children: ReactNode;
  radius?: number;
  deps: unknown[];
}) {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    o.scale.setScalar(1);
    i.position.set(0, 0, 0);
    i.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(i, true);
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    i.position.copy(sphere.center).multiplyScalar(-1);
    o.scale.setScalar(radius / sphere.radius);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return (
    <group ref={outer}>
      <group ref={inner}>{children}</group>
    </group>
  );
}

export function Studio({ intensity = 1 }: { intensity?: number }) {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#6f675c"]} />
      <Lightformer
        form="rect"
        intensity={3.2 * intensity}
        position={[0, 4, 2]}
        scale={[8, 2, 1]}
        rotation-x={Math.PI / 2.4}
      />
      <Lightformer
        form="rect"
        intensity={2 * intensity}
        position={[-4, 1, 1]}
        scale={[3, 6, 1]}
        rotation-y={Math.PI / 2}
      />
      <Lightformer
        form="rect"
        intensity={2.4 * intensity}
        position={[4, 1.5, -1]}
        scale={[3, 6, 1]}
        rotation-y={-Math.PI / 2}
      />
      <Lightformer form="ring" intensity={4 * intensity} position={[2, 3, 4]} scale={1.6} />
      <Lightformer
        form="rect"
        intensity={1.4 * intensity}
        position={[0, -2.5, 2]}
        scale={[8, 2, 1]}
        rotation-x={-Math.PI / 2.6}
        color="#f6e7cc"
      />
      <Lightformer
        form="rect"
        intensity={1.6 * intensity}
        position={[0, 1, -5]}
        scale={[10, 4, 1]}
        color="#fff8ee"
      />
    </Environment>
  );
}

function Spin({
  children,
  speed,
  still,
  turnRef,
}: {
  children: ReactNode;
  speed: number;
  still: boolean;
  turnRef?: MutableRefObject<Turn> | undefined;
}) {
  const g = useRef<THREE.Group>(null);
  const auto = useRef(0);
  useFrame((_, dt) => {
    if (!g.current || still) return;
    auto.current += dt * speed;
    const [yaw, pitch] = turnRef ? stepTurn(turnRef.current) : [0, 0];
    g.current.rotation.set(pitch, auto.current + yaw, 0);
  });
  return <group ref={g}>{children}</group>;
}

export interface StageProps {
  children: ReactNode;
  /** Auto-rotation speed in rad/s (0 to disable). */
  spin?: number;
  interactive?: boolean;
  /** Hand-turn state driven by useTurn(), for stages that sit under other content. */
  turnRef?: MutableRefObject<Turn>;
  shadow?: boolean;
  className?: string;
  camera?: [number, number, number];
  /** Render one frame and stop (thumbnail capture). */
  still?: boolean;
  onReady?: () => void;
  extra?: ReactNode;
  label: string;
}

const RM = "(prefers-reduced-motion: reduce)";
export function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(RM);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}

export function Stage({
  children,
  spin = 0.35,
  interactive = true,
  turnRef,
  shadow = true,
  className,
  camera = [0, 0.35, 4.2],
  still = false,
  onReady,
  extra,
  label,
}: StageProps) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), {
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const animate = !still && visible;
  return (
    <div
      ref={host}
      className={cn(className, interactive && "cursor-grab active:cursor-grabbing")}
      role="img"
      aria-label={label}
    >
      <Canvas
        dpr={[1, 2]}
        frameloop={animate ? "always" : "demand"}
        camera={{ position: camera, fov: 32, near: 0.1, far: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: still,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={() => onReady?.()}
      >
        <Suspense fallback={null}>
          <Studio />
          <ambientLight intensity={0.25} />
          <directionalLight position={[3, 5, 4]} intensity={1.1} />
          <Spin speed={reduced ? 0 : spin} still={still} turnRef={turnRef}>
            {children}
          </Spin>
          {extra}
          {shadow ? (
            <ContactShadows
              position={[0, -1.3, 0]}
              opacity={0.32}
              scale={6}
              blur={2.6}
              far={2.2}
              resolution={512}
              color="#1a1612"
            />
          ) : null}
        </Suspense>
        {interactive ? (
          <OrbitControls
            enablePan={false}
            enableZoom
            minDistance={2.6}
            maxDistance={7}
            minPolarAngle={0}
            maxPolarAngle={Math.PI}
            enableDamping
            dampingFactor={0.08}
          />
        ) : null}
      </Canvas>
    </div>
  );
}
