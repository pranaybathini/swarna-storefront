"use client";
/**
 * <Jewel> turns a product's ModelRecipe (pure data in the catalogue) into a 3D object.
 * Units: roughly 2 units across; <Fit> in the stage normalises final size.
 */
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import {
  alongCurve,
  bandGeometry,
  bellGeometry,
  brilliantGeometry,
  circleCurve,
  coinGeometry,
  drapeCurve,
  linkGeometry,
  octa,
  pearGeometry,
  sphere,
} from "./geometry";
import {
  beadMaterial,
  gemMaterial,
  meleeMaterial,
  metalMaterial,
  pearlMaterial,
} from "./materials";

export interface JewelProps {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  /** Cheaper materials for thumbnails/low-power devices. */
  quality?: "high" | "low";
}

type M = THREE.Material;

function Instances({
  geometry,
  material,
  matrices,
}: {
  geometry: THREE.BufferGeometry;
  material: M;
  matrices: THREE.Matrix4[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.count = matrices.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
  }, [matrices]);
  return (
    <instancedMesh ref={ref} args={[geometry, material, Math.max(matrices.length, 1)]} castShadow />
  );
}

const m4 = (
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  s: number | [number, number, number] = 1,
) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3().setScalar(s),
  );

// ── building blocks ─────────────────────────────────────────────────────────

/** An upright band (ring/bangle/hoop) in the XY plane. */
function Band({
  metal,
  R = 1,
  width = 0.22,
  thick = 0.14,
  n = 4,
}: {
  metal: M;
  R?: number;
  width?: number;
  thick?: number;
  n?: number;
}) {
  return (
    <mesh
      geometry={bandGeometry(R, width, thick, n)}
      material={metal}
      rotation={[Math.PI / 2, 0, 0]}
      castShadow
    />
  );
}

/** A stone seated with prongs. `at` is the girdle centre; table faces +Y unless `face` is "front". */
function Solitaire({
  metal,
  gem,
  at,
  size = 0.3,
  prongs = 6,
  face = "up",
}: {
  metal: M;
  gem: M;
  at: [number, number, number];
  size?: number;
  prongs?: number;
  face?: "up" | "front";
}) {
  const prongMats = useMemo(
    () =>
      Array.from({ length: prongs }, (_, i) => {
        const a = (i / prongs) * Math.PI * 2;
        return m4(
          [Math.cos(a) * size * 0.8, -size * 0.38, Math.sin(a) * size * 0.8],
          [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3],
          [size * 0.075, size * 0.95, size * 0.075],
        );
      }),
    [prongs, size],
  );
  const cyl = useMemo(() => new THREE.CylinderGeometry(1, 0.8, 1, 8), []);
  return (
    <group position={at} rotation={face === "front" ? [Math.PI / 2, 0, 0] : [0, 0, 0]}>
      <mesh geometry={brilliantGeometry(16)} material={gem} scale={size} castShadow />
      <Instances geometry={cyl} material={metal} matrices={prongMats} />
      {/* basket ring under the stone */}
      <mesh
        geometry={bandGeometry(size * 0.62, size * 0.08, size * 0.08, 2, 48)}
        material={metal}
        position={[0, -size * 0.45, 0]}
      />
    </group>
  );
}

function ringOf(count: number, R: number, y: number, s: number) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return m4([Math.cos(a) * R, y, Math.sin(a) * R], [0, -a, 0], s);
  });
}

// ── models ──────────────────────────────────────────────────────────────────

function Ring({ recipe, metal, gem, melee }: Parts) {
  const p = recipe.params ?? {};
  switch (recipe.kind) {
    case "solitaire": {
      const size = 0.2 + (p.stone ?? 0.3) * 0.45;
      return (
        <group rotation={[0.38, -0.62, 0]}>
          <Band metal={metal} R={1} width={0.2} thick={0.12} n={3} />
          {/* cathedral shoulders rising into the basket */}
          <mesh
            geometry={sphere()}
            material={metal}
            position={[0, 1.08, 0]}
            scale={[0.34, 0.1, 0.13]}
          />
          <Solitaire metal={metal} gem={gem} at={[0, 1.06 + size * 0.78, 0]} size={size} />
        </group>
      );
    }
    case "halo": {
      const petals = p.petals ?? 18;
      const lotus = petals <= 10;
      return (
        <group rotation={[0.38, -0.62, 0]}>
          <Band metal={metal} R={1} width={0.24} thick={0.14} n={3} />
          <mesh
            geometry={sphere()}
            material={metal}
            position={[0, 1.09, 0]}
            scale={[0.3, 0.12, 0.14]}
          />
          <group position={[0, 1.24, 0]}>
            <mesh
              geometry={brilliantGeometry(16)}
              material={gem}
              scale={lotus ? [0.34, 0.3, 0.26] : 0.24}
              castShadow
            />
            {lotus ? (
              <Instances
                geometry={sphere()}
                material={metal}
                matrices={ringOf(petals, 0.36, -0.06, 1).map((m) =>
                  m.multiply(m4([0, 0, 0], [0, 0, 0.5], [0.18, 0.07, 0.1])),
                )}
              />
            ) : (
              <Instances
                geometry={octa()}
                material={melee}
                matrices={ringOf(petals, 0.33, -0.02, 0.055)}
              />
            )}
            <mesh
              geometry={bandGeometry(lotus ? 0.34 : 0.3, 0.1, 0.05, 2, 64)}
              material={metal}
              position={[0, -0.12, 0]}
            />
          </group>
        </group>
      );
    }
    default: {
      const width = p.width ?? 0.22;
      const thick = p.thickness ?? 0.14;
      return (
        <group rotation={[0.42, -0.7, 0]}>
          <Band metal={metal} R={1} width={width} thick={thick} n={4} />
          {p.signet ? (
            <mesh material={metal} position={[0, 1 + thick * 0.55, 0]} castShadow>
              <cylinderGeometry args={[0.36, 0.3, thick * 0.9, 8]} />
            </mesh>
          ) : null}
        </group>
      );
    }
  }
}

function Bangle({ recipe, metal, melee }: Parts) {
  const p = recipe.params ?? {};
  if (recipe.kind === "kada") {
    const w = (p.width ?? 0.35) * 1.6;
    const beads = [
      ...ringOf(72, 1.62, w / 2 - 0.03, 0.035),
      ...ringOf(72, 1.62, -w / 2 + 0.03, 0.035),
    ];
    const motifs = ringOf(12, 1.66, 0, 1).map((m) =>
      m.multiply(m4([0, 0, 0], [0, 0, 0], [0.05, 0.12, 0.16])),
    );
    return (
      <group rotation={[Math.PI / 2 - 0.95, 0.35, 0]}>
        <mesh geometry={bandGeometry(1.5, w, 0.2, 6)} material={metal} castShadow />
        <Instances geometry={sphere("lo")} material={metal} matrices={beads} />
        <Instances geometry={sphere("lo")} material={metal} matrices={motifs} />
      </group>
    );
  }
  const tube = (p.tube ?? 0.07) * 1.9;
  const stones = p.stones ?? 0;
  const one = (z: number, key: string, tilt = 0) => (
    <group key={key} position={[0, 0, z]} rotation={[tilt, 0, 0]}>
      <Band metal={metal} R={1.5} width={tube} thick={tube} n={2} />
      {stones ? (
        <Instances
          geometry={octa()}
          material={melee}
          matrices={Array.from({ length: stones }, (_, i) => {
            const a = Math.PI * 0.08 + (i / (stones - 1)) * Math.PI * 0.84;
            return m4(
              [Math.cos(a) * (1.5 + tube * 0.45), Math.sin(a) * (1.5 + tube * 0.45), 0],
              [0, 0, a],
              0.045,
            );
          })}
        />
      ) : null}
    </group>
  );
  return (
    <group rotation={[0.95, 0.35, 0]}>
      {p.pair ? [one(-0.09, "a", 0.04), one(0.09, "b", -0.04)] : one(0, "a")}
    </group>
  );
}

function Chain({ recipe, metal, extra }: Parts & { extra?: ReactNode }) {
  const p = recipe.params ?? {};
  const link = p.link ?? 0.06;
  const curve = useMemo(() => drapeCurve("necklace"), []);
  const count = Math.round(190 * (0.06 / link) ** 0.7);
  const matrices = useMemo(
    () =>
      alongCurve(curve, count, {
        scale: () =>
          new THREE.Vector3((link / 0.06) * 1.45, link / 0.06, (link / 0.06) * (p.curb ? 0.55 : 1)),
        twist: (i) => (p.curb ? 0 : p.twist ? i * 0.6 : (i % 2) * (Math.PI / 2)),
      }),
    [curve, count, link, p.curb, p.twist],
  );
  return (
    <group>
      <Instances geometry={linkGeometry()} material={metal} matrices={matrices} />
      {extra}
    </group>
  );
}

function Pendant({ recipe, metal, gem, melee }: Parts) {
  const p = recipe.params ?? {};
  const curve = useMemo(() => drapeCurve("short"), []);
  const chain = useMemo(
    () =>
      alongCurve(curve, 60, {
        scale: () => new THREE.Vector3(0.7, 0.5, 0.5),
        twist: (i) => (i % 2) * (Math.PI / 2),
      }),
    [curve],
  );
  let body: ReactNode;
  if (p.bar) {
    body = (
      <group position={[0, 0.5, 0.08]} rotation={[-0.5, 0, Math.PI / 2]}>
        <mesh material={metal} castShadow scale={[0.07, 0.5, 0.035]}>
          <capsuleGeometry args={[1, 1.4, 8, 24]} />
        </mesh>
      </group>
    );
  } else if (p.drop) {
    body = (
      <group position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, -Math.PI / 2]}>
        <mesh geometry={pearGeometry()} material={gem} scale={0.32} castShadow />
        <Instances
          geometry={octa()}
          material={melee}
          matrices={Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            const rx = 0.42 + Math.max(0, Math.cos(a)) * 0.34;
            return m4([Math.cos(a) * rx, 0.02, Math.sin(a) * 0.38], [0, 0, 0], 0.045);
          })}
        />
      </group>
    );
  } else {
    // medallion: Om / initial — a disc with a raised border and a central motif
    body = (
      <group position={[0, 0.18, 0.05]} rotation={[Math.PI / 2 - 0.45, 0, 0]}>
        <mesh geometry={coinGeometry()} material={metal} scale={[0.38, 0.5, 0.38]} castShadow />
        <mesh
          geometry={bandGeometry(0.2, 0.04, 0.04, 2, 64)}
          material={metal}
          position={[0, 0.06, 0]}
        />
        {p.om ? (
          <Instances
            geometry={sphere()}
            material={metal}
            matrices={ringOf(6, 0.1, 0.07, 1).map((mm) =>
              mm.multiply(m4([0, 0, 0], [0, 0, 0], [0.09, 0.03, 0.05])),
            )}
          />
        ) : (
          <mesh
            material={metal}
            position={[0, 0.07, 0]}
            scale={[0.07, 0.03, 0.12]}
            geometry={sphere()}
          />
        )}
      </group>
    );
  }
  return (
    <group>
      <Instances geometry={linkGeometry()} material={metal} matrices={chain} />
      <mesh
        geometry={bandGeometry(0.07, 0.04, 0.03, 2, 32)}
        material={metal}
        position={[0, 0.58, 0]}
      />
      {body}
    </group>
  );
}

function Earring({ recipe, metal, gem, pearl }: Parts) {
  const p = recipe.params ?? {};
  if (recipe.kind === "hoop") {
    const R = p.radius ?? 0.9;
    return (
      <group>
        <group position={[-1.05, 0, 0]} rotation={[0.2, 0.75, 0]}>
          <Band metal={metal} R={R} width={0.17} thick={0.17} n={2} />
        </group>
        <group position={[1.05, 0, 0]} rotation={[0.2, -0.75, 0]}>
          <Band metal={metal} R={R} width={0.17} thick={0.17} n={2} />
        </group>
      </group>
    );
  }
  if (recipe.kind === "jhumka") {
    const accent = recipe.accent ? new THREE.Color(recipe.accent) : null;
    const fringe = ringOf(20, 0.98, -0.02, 1).map((m) =>
      m.multiply(m4([0, -0.12, 0], [0, 0, 0], 0.07)),
    );
    const drops = ringOf(4, 0.55, -0.35, 0.12);
    void accent;
    return (
      <group rotation={[0.12, 0.4, 0]}>
        <mesh
          geometry={bellGeometry()}
          material={metal}
          position={[0, -0.9, 0]}
          scale={0.95}
          castShadow
        />
        <group rotation={[Math.PI / 2.2, 0, 0]} position={[0, 0.5, 0.05]}>
          <mesh material={metal} scale={[0.34, 0.08, 0.34]} geometry={sphere()} castShadow />
          <Instances
            geometry={sphere("lo")}
            material={metal}
            matrices={ringOf(10, 0.34, 0.02, 0.065)}
          />
          <mesh
            geometry={brilliantGeometry(12)}
            material={gem}
            scale={0.14}
            position={[0, 0.07, 0]}
          />
        </group>
        <mesh
          geometry={bandGeometry(0.07, 0.035, 0.035, 2, 24)}
          material={metal}
          position={[0, 0.2, 0]}
          rotation={[0, 0, Math.PI / 2]}
        />
        <group position={[0, -0.9, 0]}>
          <Instances geometry={sphere()} material={pearl} matrices={fringe} />
          {recipe.gem ? <Instances geometry={sphere()} material={gem} matrices={drops} /> : null}
        </group>
      </group>
    );
  }
  // stud pair
  const isPearl = !!p.pearl;
  const stud = (x: number) => (
    <group key={x} position={[x, 0, 0]}>
      {isPearl ? (
        <>
          <mesh geometry={sphere()} material={pearl} scale={0.48} castShadow />
          <mesh
            geometry={bandGeometry(0.22, 0.08, 0.05, 2, 48)}
            material={metal}
            position={[0, -0.36, 0]}
          />
        </>
      ) : (
        <Solitaire metal={metal} gem={gem} at={[0, 0, 0]} size={0.42} prongs={4} />
      )}
    </group>
  );
  return <group rotation={[0.8, 0, 0]}>{[stud(-0.65), stud(0.65)]}</group>;
}

function Necklace({ recipe, metal, gem, melee, pearl }: Parts) {
  const p = recipe.params ?? {};
  const kind = p.choker ? "choker" : p.long ? "long" : "necklace";
  const curve = useMemo(() => drapeCurve(kind), [kind]);
  if (p.line) {
    const settings = alongCurve(curve, 42, {
      from: 0.18,
      to: 0.82,
      scale: (i) => new THREE.Vector3().setScalar(0.05 + Math.sin((i / 41) * Math.PI) * 0.035),
    });
    const chain = alongCurve(curve, 120, {
      scale: () => new THREE.Vector3(0.55, 0.45, 0.45),
      twist: (i) => (i % 2) * (Math.PI / 2),
    });
    return (
      <group>
        <Instances geometry={linkGeometry()} material={metal} matrices={chain} />
        <Instances geometry={octa()} material={melee} matrices={settings} />
      </group>
    );
  }
  if (p.choker) {
    const plates = alongCurve(curve, 19, {
      from: 0.14,
      to: 0.86,
      scale: () => new THREE.Vector3(0.17, 0.2, 0.05),
    });
    const polki = alongCurve(curve, 19, {
      from: 0.14,
      to: 0.86,
      scale: () => new THREE.Vector3(0.11, 0.13, 0.04),
      offset: () => new THREE.Vector3(0, 0, 0.04),
    });
    const drops = alongCurve(curve, 19, {
      from: 0.14,
      to: 0.86,
      scale: () => new THREE.Vector3(0.06, 0.085, 0.06),
      offset: () => new THREE.Vector3(0, -0.3, 0.02),
    });
    const accentMat = gemMaterial(recipe.accent ?? "#1e6b50");
    return (
      <group>
        <Instances geometry={sphere("lo")} material={metal} matrices={plates} />
        <Instances
          geometry={sphere("lo")}
          material={meleeMaterial(recipe.gem ?? "#e9e4d6")}
          matrices={polki}
        />
        <Instances geometry={sphere()} material={accentMat} matrices={drops} />
        <Instances
          geometry={sphere("lo")}
          material={pearl}
          matrices={alongCurve(curve, 60, { from: 0, to: 0.14, scale: 0.035 })}
        />
        <Instances
          geometry={sphere("lo")}
          material={pearl}
          matrices={alongCurve(curve, 60, { from: 0.86, to: 1, scale: 0.035 })}
        />
      </group>
    );
  }
  // long beaded haar
  void gem;
  return (
    <Instances
      geometry={sphere()}
      material={metal}
      matrices={alongCurve(curve, 150, {
        scale: (i) => new THREE.Vector3().setScalar(i % 6 === 0 ? 0.075 : 0.05),
      })}
    />
  );
}

function Mangalsutra({ recipe, metal, gem, melee }: Parts) {
  const p = recipe.params ?? {};
  const curve = useMemo(() => drapeCurve(p.vati ? "necklace" : "choker"), [p.vati]);
  const n = 170;
  const all = alongCurve(curve, n, { scale: 0.038 });
  const black = all.filter((_, i) => i % 9 !== 0);
  const gold = all
    .filter((_, i) => i % 9 === 0)
    .map((m) => m.clone().multiply(m4([0, 0, 0], [0, 0, 0], 1.35)));
  const bottom = curve.getPointAt(0.5);
  return (
    <group>
      <Instances geometry={sphere("lo")} material={beadMaterial("#0d0c0b")} matrices={black} />
      <Instances geometry={sphere("lo")} material={metal} matrices={gold} />
      <group position={[bottom.x, bottom.y - 0.32, bottom.z + 0.05]}>
        {p.vati ? (
          <>
            <mesh
              geometry={sphere()}
              material={metal}
              position={[-0.2, 0, 0]}
              scale={[0.19, 0.19, 0.08]}
              castShadow
            />
            <mesh
              geometry={sphere()}
              material={metal}
              position={[0.2, 0, 0]}
              scale={[0.19, 0.19, 0.08]}
              castShadow
            />
          </>
        ) : (
          <group rotation={[Math.PI / 2, 0, 0]}>
            <mesh geometry={brilliantGeometry(16)} material={gem} scale={0.16} />
            <Instances geometry={octa()} material={melee} matrices={ringOf(8, 0.22, 0, 0.04)} />
            <mesh geometry={bandGeometry(0.22, 0.05, 0.05, 2, 48)} material={metal} />
          </group>
        )}
      </group>
    </group>
  );
}

function NosePin({ recipe, metal, gem }: Parts) {
  if (recipe.params?.flower) {
    return (
      <group rotation={[0.9, 0, 0]}>
        <Instances
          geometry={sphere()}
          material={metal}
          matrices={ringOf(5, 0.34, 0, 1).map((m) =>
            m.multiply(m4([0, 0, 0], [0, 0, 0], [0.26, 0.1, 0.2])),
          )}
        />
        <mesh geometry={sphere()} material={metal} scale={0.14} position={[0, 0.06, 0]} />
        <mesh material={metal} position={[0, -0.5, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.9, 12]} />
        </mesh>
      </group>
    );
  }
  return (
    <group rotation={[0.55, 0, 0.25]}>
      <mesh geometry={brilliantGeometry(16)} material={gem} scale={0.42} position={[0, 0.05, 0]} />
      <mesh
        geometry={bandGeometry(0.43, 0.22, 0.06, 4, 64)}
        material={metal}
        position={[0, -0.02, 0]}
      />
      <mesh material={metal} position={[0, -0.7, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 1, 12]} />
      </mesh>
    </group>
  );
}

function Coin({ recipe, metal }: Parts) {
  const p = recipe.params ?? {};
  return (
    <group rotation={[Math.PI / 2 - 0.35, 0, 0]}>
      <mesh geometry={coinGeometry()} material={metal} scale={[1.2, 1, 1.2]} castShadow />
      <mesh
        geometry={bandGeometry(0.7, 0.03, 0.03, 2, 96)}
        material={metal}
        position={[0, 0.1, 0]}
      />
      {p.lakshmi ? (
        <Instances
          geometry={sphere()}
          material={metal}
          matrices={ringOf(8, 0.28, 0.11, 1).map((m) =>
            m.multiply(m4([0, 0, 0], [0, 0, 0], [0.24, 0.04, 0.1])),
          )}
        />
      ) : (
        <mesh material={metal} position={[0, 0.1, 0]} scale={[0.38, 0.03, 0.38]}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
        </mesh>
      )}
    </group>
  );
}

function Anklet({ metal }: Parts) {
  const curve = useMemo(() => drapeCurve("anklet"), []);
  const links = alongCurve(curve, 150, {
    scale: () => new THREE.Vector3(0.9, 0.7, 0.7),
    twist: (i) => (i % 2) * (Math.PI / 2),
  });
  const bells = alongCurve(curve, 14, {
    from: 0.12,
    to: 0.88,
    scale: 0.075,
    offset: () => new THREE.Vector3(0, -0.1, 0),
  });
  return (
    <group>
      <Instances geometry={linkGeometry()} material={metal} matrices={links} />
      <Instances geometry={sphere()} material={metal} matrices={bells} />
    </group>
  );
}

function Bracelet({ recipe, metal, melee }: Parts) {
  const p = recipe.params ?? {};
  const curve = useMemo(() => circleCurve(1.4), []);
  if (p.tennis) {
    return (
      <group rotation={[1.1, 0, 0]}>
        <Instances
          geometry={sphere("lo")}
          material={metal}
          matrices={alongCurve(curve, 50, { scale: () => new THREE.Vector3(0.09, 0.09, 0.06) })}
        />
        <Instances
          geometry={octa()}
          material={melee}
          matrices={alongCurve(curve, 50, {
            scale: 0.075,
            offset: (_, pt) =>
              pt
                .clone()
                .normalize()
                .multiplyScalar(0.04)
                .add(new THREE.Vector3(0, 0, 0.05)),
          })}
        />
      </group>
    );
  }
  if (p.beads) {
    const all = alongCurve(curve, 34, { scale: 0.09 });
    return (
      <group rotation={[1.1, 0, 0]} scale={0.7}>
        <Instances
          geometry={sphere()}
          material={beadMaterial()}
          matrices={all.filter((_, i) => i % 3 !== 0)}
        />
        <Instances
          geometry={sphere()}
          material={metal}
          matrices={all
            .filter((_, i) => i % 3 === 0)
            .map((m) => m.multiply(m4([0, 0, 0], [0, 0, 0], 1.25)))}
        />
      </group>
    );
  }
  return (
    <group rotation={[1.1, 0, 0]}>
      <Instances
        geometry={linkGeometry()}
        material={metal}
        matrices={alongCurve(curve, 26, {
          scale: () => new THREE.Vector3(3.4, 2.6, 1.1),
          twist: () => Math.PI / 2,
        })}
      />
    </group>
  );
}

interface Parts {
  recipe: ModelRecipe;
  metal: M;
  gem: M;
  melee: M;
  pearl: M;
}

export function Jewel({ recipe, purity, colour, quality = "high" }: JewelProps) {
  const finish =
    recipe.accent === "#3b3b3b"
      ? "oxidised"
      : recipe.params?.signet || recipe.kind === "kada"
        ? "polish"
        : "polish";
  const metal = metalMaterial(purity, colour, finish);
  const gem =
    quality === "high"
      ? gemMaterial(recipe.gem ?? "#ffffff")
      : meleeMaterial(recipe.gem ?? "#ffffff");
  const melee = meleeMaterial(
    recipe.accent &&
      recipe.kind !== "jhumka" &&
      recipe.kind !== "mangalsutra" &&
      recipe.kind !== "bracelet"
      ? recipe.accent
      : "#ffffff",
  );
  const pearl = pearlMaterial(
    recipe.kind === "stud" ? recipe.gem : recipe.accent === "#f3ece0" ? recipe.accent : undefined,
  );
  const parts: Parts = { recipe, metal, gem, melee, pearl };
  switch (recipe.kind) {
    case "solitaire":
    case "band":
    case "halo":
      return <Ring {...parts} />;
    case "bangle":
    case "kada":
      return <Bangle {...parts} />;
    case "chain":
      return <Chain {...parts} />;
    case "pendant":
      return <Pendant {...parts} />;
    case "stud":
    case "jhumka":
    case "hoop":
      return <Earring {...parts} />;
    case "necklace":
      return <Necklace {...parts} />;
    case "mangalsutra":
      return <Mangalsutra {...parts} />;
    case "nosepin":
      return <NosePin {...parts} />;
    case "coin":
    case "bar":
      return <Coin {...parts} />;
    case "anklet":
      return <Anklet {...parts} />;
    case "bracelet":
      return <Bracelet {...parts} />;
  }
}
