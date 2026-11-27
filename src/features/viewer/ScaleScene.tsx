"use client";
/**
 * The jeweller's scale (home page signature): the piece rests on a hanging brass pan. When the
 * piece changes, the pan dips under the new weight and settles — critically damped, no bounce.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { panGeometry } from "./geometry";
import { Jewel } from "./Jewel";
import { Fit, Stage } from "./Stage";

const brass = new THREE.MeshPhysicalMaterial({ color: "#c9a660", metalness: 1, roughness: 0.34, envMapIntensity: 1 });
const cord = new THREE.MeshStandardMaterial({ color: "#8a6a2b", metalness: 0.6, roughness: 0.5 });

function Pan({ weightKey, children }: { weightKey: string; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const v = useRef({ y: 0, vel: 0 });
  const reduce = useRef(false);
  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce.current) v.current.vel = -1.1; // the new piece lands
  }, [weightKey]);
  useFrame((_, dt) => {
    const s = v.current;
    // critically damped spring toward rest (ω = 9)
    const w = 9;
    const a = -w * w * s.y - 2 * w * s.vel;
    s.vel += a * Math.min(dt, 0.05);
    s.y += s.vel * Math.min(dt, 0.05);
    if (g.current) g.current.position.y = s.y * 0.35;
  });
  const cords = useMemo(
    () =>
      [0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4; // no cord passes directly behind the piece
        const base = new THREE.Vector3(Math.cos(a) * 1.9, 0.2, Math.sin(a) * 1.9);
        const top = new THREE.Vector3(0, 4.2, 0);
        const mid = base.clone().add(top).multiplyScalar(0.5);
        const len = base.distanceTo(top);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(base).normalize());
        return { mid, len, q };
      }),
    [],
  );
  return (
    <group ref={g}>
      <mesh geometry={panGeometry()} material={brass} receiveShadow />
      {cords.map((c, i) => (
        <mesh key={i} position={c.mid} quaternion={c.q} material={cord}>
          <cylinderGeometry args={[0.012, 0.012, c.len, 6]} />
        </mesh>
      ))}
      <group position={[0, 1.15, 0]}>{children}</group>
    </group>
  );
}

export function ScaleScene({ recipe, purity, colour, weightKey, label }: { recipe: ModelRecipe; purity: Purity; colour?: GoldColour | undefined; weightKey: string; label: string }) {
  return (
    <Stage label={label} className="size-full" interactive={false} spin={0} shadow camera={[0, 1.6, 8.2]} extra={null}>
      <group position={[0, -1.2, 0]} scale={0.82}>
        <Pan weightKey={weightKey}>
          <SpinSlow>
            <Fit deps={[recipe, purity, colour]} radius={1.05}>
              <Jewel recipe={recipe} purity={purity} colour={colour} />
            </Fit>
          </SpinSlow>
        </Pan>
      </group>
    </Stage>
  );
}

function SpinSlow({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const reduce = useRef(false);
  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);
  useFrame((_, dt) => {
    if (g.current && !reduce.current) g.current.rotation.y += dt * 0.32;
  });
  return <group ref={g}>{children}</group>;
}
