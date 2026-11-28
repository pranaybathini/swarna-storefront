import * as THREE from "three";

/**
 * Procedural geometry for jewellery. Everything is generated from a few parameters, so every
 * design in the catalogue is a recipe rather than an asset (PRODUCT.md: no photography).
 */

const cache = new Map<string, THREE.BufferGeometry>();
const memo = (key: string, make: () => THREE.BufferGeometry) =>
  cache.get(key) ?? (cache.set(key, make()), cache.get(key)!);

/** Superellipse cross-section: n=2 is round, n≈4 a comfort-fit band, larger is boxier. */
function superellipse(cx: number, a: number, b: number, n: number, seg = 40): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    pts.push(new THREE.Vector2(cx + a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)));
  }
  return pts;
}

/**
 * A ring-shaped solid turned on a lathe: radius R, width along the axis, radial thickness.
 * Lathe axis is Y; callers rotate it to stand upright.
 */
export function bandGeometry(R: number, width: number, thick: number, n = 4, radial = 128) {
  return memo(`band:${R}:${width}:${thick}:${n}`, () => {
    const g = new THREE.LatheGeometry(superellipse(R, thick / 2, width / 2, n), radial);
    g.computeVertexNormals();
    return g;
  });
}

/** Round brilliant: table, crown, girdle, pavilion — faceted by low radial segments + flat shading. */
export function brilliantGeometry(segments = 16) {
  return memo(`brilliant:${segments}`, () => {
    const p = [
      new THREE.Vector2(0, 0.3),
      new THREE.Vector2(0.56, 0.3), // table edge
      new THREE.Vector2(0.86, 0.17), // star/bezel
      new THREE.Vector2(1, 0.04), // girdle top
      new THREE.Vector2(1, -0.02), // girdle bottom
      new THREE.Vector2(0.5, -0.45), // lower girdle facets
      new THREE.Vector2(0, -0.86), // culet
    ].reverse();
    const g = new THREE.LatheGeometry(p, segments);
    return g.toNonIndexed();
  });
}

/** Pear / teardrop: a brilliant stretched along one axis with a pointed end. */
export function pearGeometry() {
  return memo("pear", () => {
    const g = brilliantGeometry(14).clone();
    const pos = g.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // stretch +x into a point
      const k = x > 0 ? 1 + x * 0.9 : 1;
      pos.setX(i, x * k);
      pos.setZ(i, z * (x > 0 ? 1 - x * 0.25 : 1));
    }
    g.computeVertexNormals();
    return g;
  });
}

/** A shallow brass-like dish: the balance pan on the home page. */
export function panGeometry() {
  return memo("pan", () => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push(new THREE.Vector2(t * 1.9, 0.18 * t ** 2.2));
    }
    pts.push(new THREE.Vector2(1.96, 0.2), new THREE.Vector2(1.98, 0.17));
    for (let i = 24; i >= 0; i--) {
      const t = i / 24;
      pts.push(new THREE.Vector2(t * 1.86, 0.18 * t ** 2.2 - 0.04));
    }
    const g = new THREE.LatheGeometry(pts, 96);
    g.computeVertexNormals();
    return g;
  });
}

/** Bell for jhumkas: an open dome. */
export function bellGeometry() {
  return memo("bell", () => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const y = 1 - t;
      const r = 0.08 + Math.sin(t * Math.PI * 0.5) ** 1.3 * 0.95 + (t > 0.92 ? (t - 0.92) * 1.2 : 0);
      pts.push(new THREE.Vector2(r, y));
    }
    // Lathe normals face outward when the profile runs bottom → top.
    const g = new THREE.LatheGeometry(pts.reverse(), 64);
    g.computeVertexNormals();
    return g;
  });
}

/** Coin blank with a raised rim on both faces. */
export function coinGeometry() {
  return memo("coin", () => {
    const pts = [
      [0, -0.09], [0.86, -0.09], [0.88, -0.12], [1, -0.12], [1.02, -0.1], [1.02, 0.1], [1, 0.12], [0.88, 0.12], [0.86, 0.09], [0, 0.09],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 128);
    g.computeVertexNormals();
    return g;
  });
}

export function linkGeometry() {
  return memo("link", () => {
    const g = new THREE.TorusGeometry(0.06, 0.018, 10, 20);
    g.userData.role = "link";
    return g;
  });
}

export function sphere(detail: "lo" | "hi" = "hi") {
  return memo(`sphere:${detail}`, () => new THREE.SphereGeometry(1, detail === "hi" ? 32 : 14, detail === "hi" ? 24 : 10));
}

export function octa() {
  return memo("octa", () => new THREE.OctahedronGeometry(1, 0));
}

/** Drape curves in the XY plane (Y up), slightly curved in Z as if laid on a bust. */
export function drapeCurve(kind: "choker" | "necklace" | "long" | "anklet" | "short") {
  const spec = {
    choker: { w: 1.5, top: 1.25, bottom: -0.55, z: 0.5 },
    necklace: { w: 1.45, top: 1.4, bottom: -1.05, z: 0.45 },
    long: { w: 1.25, top: 1.6, bottom: -1.9, z: 0.35 },
    anklet: { w: 1.7, top: 0.9, bottom: -0.9, z: 0.6 },
    short: { w: 0.55, top: 1.25, bottom: 0.55, z: 0.1 },
  }[kind];
  const { w, top, bottom, z } = spec;
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-w * 0.92, top, -z),
      new THREE.Vector3(-w, (top + bottom) * 0.55, -z * 0.4),
      new THREE.Vector3(-w * 0.62, bottom * 0.82, z * 0.3),
      new THREE.Vector3(0, bottom, z * 0.5),
      new THREE.Vector3(w * 0.62, bottom * 0.82, z * 0.3),
      new THREE.Vector3(w, (top + bottom) * 0.55, -z * 0.4),
      new THREE.Vector3(w * 0.92, top, -z),
    ],
    false,
    "centripetal",
  );
}

export function circleCurve(R: number) {
  const pts = Array.from({ length: 64 }, (_, i) => {
    const t = (i / 64) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(t) * R, Math.sin(t) * R, 0);
  });
  return new THREE.CatmullRomCurve3(pts, true);
}

/** Matrices for `count` instances spaced evenly along a curve, oriented to its tangent. */
export function alongCurve(
  curve: THREE.Curve<THREE.Vector3>,
  count: number,
  opts: { scale?: number | ((i: number) => THREE.Vector3); twist?: (i: number) => number; offset?: (i: number, p: THREE.Vector3) => THREE.Vector3; from?: number; to?: number } = {},
): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  const up = new THREE.Vector3(0, 0, 1);
  const from = opts.from ?? 0;
  const to = opts.to ?? 1;
  for (let i = 0; i < count; i++) {
    const t = from + ((to - from) * (i + 0.5)) / count;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan);
    if (opts.twist) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), opts.twist(i)));
    void up;
    const s = typeof opts.scale === "function" ? opts.scale(i) : new THREE.Vector3().setScalar(opts.scale ?? 1);
    const pos = opts.offset ? p.add(opts.offset(i, p)) : p;
    out.push(new THREE.Matrix4().compose(pos, q, s));
  }
  return out;
}
