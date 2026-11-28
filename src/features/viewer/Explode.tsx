"use client";
/**
 * The exploded price, in 3D. Wraps any <Jewel> and separates it into the parts a Swarna price
 * is made of, driven by the story step the page is on:
 *
 *   metal   → stones fade back, the metal body is what you're paying for by weight
 *   making  → a fine drawing of the metal's form lifts into view: the design and the handwork
 *   stones  → every stone rises off its seat and the metal steps back
 *   gst     → a hairline band closes around the whole piece
 *   total   → it all settles back into one piece
 *
 * Works on every recipe without per-model code: parts are found by material after mount
 * (metal is the only fully metallic material). Motion is critically damped ("weight, not
 * bounce"); the story drives targets, never positions directly, so scroll jitter can't shake it.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { Jewel } from "./Jewel";

export type StoryStep = "whole" | "metal" | "making" | "stones" | "hallmark" | "gst" | "total";

/** Written by the page, read every frame. `step` is the active step's name. */
export interface StoryCursor {
  step: StoryStep;
}

interface Channels {
  lift: number; // stones raised off the piece
  stoneOpacity: number;
  metalOpacity: number;
  wire: number; // the drawing of the form
  band: number; // GST band
}

const TARGETS: Record<StoryStep, Channels> = {
  whole: { lift: 0, stoneOpacity: 1, metalOpacity: 1, wire: 0, band: 0 },
  metal: { lift: 0, stoneOpacity: 0.12, metalOpacity: 1, wire: 0, band: 0 },
  making: { lift: 0, stoneOpacity: 0.12, metalOpacity: 0.55, wire: 1, band: 0 },
  stones: { lift: 1, stoneOpacity: 1, metalOpacity: 0.3, wire: 0, band: 0 },
  hallmark: { lift: 0.55, stoneOpacity: 1, metalOpacity: 1, wire: 0, band: 0 },
  gst: { lift: 0, stoneOpacity: 1, metalOpacity: 1, wire: 0, band: 1 },
  total: { lift: 0, stoneOpacity: 1, metalOpacity: 1, wire: 0, band: 0 },
};

interface Part {
  object: THREE.Object3D;
  base: THREE.Vector3;
  /** Lift offset in the part's parent space at lift = 1. */
  delta: THREE.Vector3;
}

export function ExplodedJewel({
  recipe,
  purity,
  colour,
  cursor,
  accent = "#8a6a2b",
}: {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  cursor: MutableRefObject<StoryCursor>;
  accent?: string;
}) {
  const root = useRef<THREE.Group>(null);
  const band = useRef<THREE.Mesh>(null);
  const state = useRef<Channels>({ ...TARGETS.whole });
  // Everything the frame loop mutates lives in this ref (three.js objects, owned imperatively).
  const rig = useRef<{
    stones: Part[];
    stoneMats: THREE.Material[];
    metalMats: THREE.Material[];
    wires: THREE.Object3D[];
    wireMat: THREE.MeshBasicMaterial;
    bandMat: THREE.MeshBasicMaterial;
    radius: number;
  } | null>(null);

  useLayoutEffect(() => {
    const r = root.current;
    if (!r) return;
    const wireMat = new THREE.MeshBasicMaterial({
      color: accent,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const bandMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    if (band.current) band.current.material = bandMat;
    r.updateWorldMatrix(true, true);
    const rootInv = r.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    // Bounds in root space.
    r.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== band.current) {
        const b = new THREE.Box3().setFromObject(o, true).applyMatrix4(rootInv);
        box.union(b);
      }
    });
    const centre = box.getCenter(new THREE.Vector3());
    const radius = box.getBoundingSphere(new THREE.Sphere()).radius || 1;
    // The GST band hugs the piece's footprint, not its height (a tall jhumka mustn't get a wide band).
    const footprint = Math.max(box.max.x - centre.x, box.max.z - centre.z, radius * 0.45);

    const clones = new Map<THREE.Material, THREE.Material>();
    const own = (m: THREE.Material) => {
      let c = clones.get(m);
      if (!c) {
        c = m.clone();
        c.transparent = true;
        clones.set(m, c);
      }
      return c;
    };
    const stones: Part[] = [];
    const metalMats = new Set<THREE.Material>();
    const stoneMats = new Set<THREE.Material>();
    const wires: THREE.Object3D[] = [];
    const meshes: THREE.Mesh[] = [];
    r.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== band.current) meshes.push(o as THREE.Mesh);
    });
    const m3 = new THREE.Matrix3();
    for (const mesh of meshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const mine = own(mat) as THREE.MeshStandardMaterial;
      mesh.material = mine;
      if (mat.metalness === 1) {
        metalMats.add(mine);
        const wire = (mesh as THREE.InstancedMesh).isInstancedMesh
          ? Object.assign(
              new THREE.InstancedMesh(mesh.geometry, wireMat, (mesh as THREE.InstancedMesh).count),
              { instanceMatrix: (mesh as THREE.InstancedMesh).instanceMatrix },
            )
          : new THREE.Mesh(mesh.geometry, wireMat);
        wire.position.copy(mesh.position);
        wire.quaternion.copy(mesh.quaternion);
        wire.scale.copy(mesh.scale).multiplyScalar(1.002);
        wire.renderOrder = 2;
        mesh.parent?.add(wire);
        wires.push(wire);
      } else {
        stoneMats.add(mine);
        const c = new THREE.Box3()
          .setFromObject(mesh, true)
          .applyMatrix4(rootInv)
          .getCenter(new THREE.Vector3());
        const radial = new THREE.Vector3(c.x - centre.x, 0, c.z - centre.z);
        if (radial.lengthSq() > 1e-6) radial.normalize();
        const rootDelta = new THREE.Vector3(0, radius * 0.36, 0).addScaledVector(
          radial,
          radius * 0.1,
        );
        // Express the root-space offset in the mesh's parent space.
        const parentToRoot = new THREE.Matrix4().multiplyMatrices(
          rootInv,
          mesh.parent!.matrixWorld,
        );
        const delta = rootDelta.applyMatrix3(m3.setFromMatrix4(parentToRoot.invert()));
        stones.push({ object: mesh, base: mesh.position.clone(), delta });
      }
    }
    rig.current = {
      stones,
      stoneMats: [...stoneMats],
      metalMats: [...metalMats],
      wires,
      wireMat,
      bandMat,
      radius: footprint,
    };
    band.current?.position.copy(centre);
    return () => {
      for (const w of wires) w.removeFromParent();
      for (const c of clones.values()) c.dispose();
      wireMat.dispose();
      bandMat.dispose();
      rig.current = null;
    };
  }, [recipe, purity, colour, accent]);

  useFrame((_, dt) => {
    const rg = rig.current;
    if (!rg) return;
    const t = TARGETS[cursor.current.step];
    const s = state.current;
    const k = Math.min(dt, 0.05);
    for (const key of Object.keys(s) as (keyof Channels)[])
      s[key] = THREE.MathUtils.damp(s[key], t[key], 5.5, k);

    for (const p of rg.stones)
      p.object.position.copy(p.base).addScaledVector(p.delta, easeInOut(s.lift));
    for (const m of rg.stoneMats) setOpacity(m, s.stoneOpacity);
    for (const m of rg.metalMats) setOpacity(m, s.metalOpacity);
    rg.wireMat.opacity = s.wire * 0.32;
    rg.wireMat.visible = s.wire > 0.01;
    rg.bandMat.opacity = s.band * 0.9;
    if (band.current) {
      band.current.visible = s.band > 0.01;
      band.current.scale.setScalar(rg.radius * (1.3 + (1 - s.band) * 0.12));
    }
  });

  return (
    <group ref={root}>
      <Jewel recipe={recipe} purity={purity} colour={colour} />
      <mesh ref={band} rotation={[Math.PI / 2 - 0.18, 0, 0]} scale={0.0001} visible={false}>
        <torusGeometry args={[1, 0.0045, 6, 220]} />
      </mesh>
    </group>
  );
}

function setOpacity(m: THREE.Material, o: number) {
  m.opacity = o;
  m.depthWrite = o > 0.95;
}

const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
