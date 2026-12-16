import * as THREE from 'three';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Polar angle boundary phiMax(theta) defining the classic open-face jet helmet silhouette:
 * - High rounded forehead brow at front (theta = 0)
 * - Sweeps down around the temples & ear/cheek flaps (|theta| ~ 0.55*PI)
 * - Rises slightly at the rear nape (|theta| = PI)
 */
export function getHelmetPhiMax(theta: number): number {
  const a = Math.abs(theta) / Math.PI; // 0 = front (+Z), 1 = back (-Z)
  const tFace = smoothstep(0.14, 0.48, a);
  const tNape = smoothstep(0.64, 0.96, a);
  const browPhi = 0.34 * Math.PI;
  const cheekPhi = 0.79 * Math.PI;
  const napePhi = 0.65 * Math.PI;
  return browPhi + (cheekPhi - browPhi) * tFace - (cheekPhi - napePhi) * tNape;
}

/**
 * Evaluates a point on the sculpted open-face helmet shell surface.
 * theta in [-PI, PI], phi in [0, phiMax(theta)], radialOffset in world units.
 */
export function evalShellPoint(
  theta: number,
  phi: number,
  radialOffset = 0,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const a = Math.abs(theta) / Math.PI;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);

  // Classic elongated oval motorcycle shell proportions
  const rxBase = 0.92;
  const ryBase = 1.02;
  const rzBase = 1.07;

  // Subtle temple/ear cheek fullness + slight lower rim tuck + occipital back contour
  const earFlare = 0.045 * Math.pow(sinPhi, 2) * Math.pow(sinTheta, 2);
  const lowerTuck = -0.045 * smoothstep(0.58 * Math.PI, 0.8 * Math.PI, phi);
  const backFullness = 0.045 * Math.exp(-Math.pow((a - 0.85) / 0.25, 2)) * sinPhi;

  const rScale = 1 + earFlare + lowerTuck;
  const x = (rxBase * rScale + radialOffset) * sinPhi * sinTheta;
  const y = (ryBase + radialOffset) * cosPhi;
  const z = ((rzBase + backFullness) * rScale + radialOffset) * sinPhi * cosTheta;

  return target.set(x, y, z);
}

/**
 * Computes approximate outward unit normal on the helmet shell via finite differences.
 */
export function evalShellNormal(theta: number, phi: number): THREE.Vector3 {
  const eps = 0.004;
  const p = evalShellPoint(theta, phi, 0, new THREE.Vector3());
  const pTheta = evalShellPoint(theta + eps, phi, 0, new THREE.Vector3());
  const pPhi = evalShellPoint(theta, Math.min(Math.PI * 0.95, phi + eps), 0, new THREE.Vector3());
  const dTheta = pTheta.sub(p);
  const dPhi = pPhi.sub(p);
  // Cross order chosen for outward normal on (+X, +Y, +Z) right-handed grid
  return new THREE.Vector3().crossVectors(dPhi, dTheta).normalize();
}

/**
 * Builds the outer painted shell surface with clean UVs and tangents.
 */
export function createOuterShellGeometry(uSegs = 96, vSegs = 56): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vNorm = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const uNorm = iu / uSegs;
      const theta = (uNorm * 2 - 1) * Math.PI;
      const phiMax = getHelmetPhiMax(theta);
      const phi = vNorm * phiMax;

      const pt = evalShellPoint(theta, phi, 0);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(uNorm, vNorm);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;

      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeTangents();
  return geo;
}

/**
 * Builds the inner shell / EPS liner wall offset inward from the outer shell.
 */
export function createInnerLinerGeometry(
  radialInset = -0.068,
  uSegs = 72,
  vSegs = 40
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vNorm = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const uNorm = iu / uSegs;
      const theta = (uNorm * 2 - 1) * Math.PI;
      const phiMax = getHelmetPhiMax(theta);
      const phi = vNorm * phiMax;

      const pt = evalShellPoint(theta, phi, radialInset);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(uNorm, vNorm);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;

      // Flipped winding so normals point inward into the helmet cavity
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the continuous rounded rubber/leather rim beading tracing the helmet opening.
 */
export function createRimBeadingGeometry(
  segments = 128,
  tubeRadius = 0.036
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = ((i / segments) * 2 - 1) * Math.PI;
    const phiMax = getHelmetPhiMax(theta);
    pts.push(evalShellPoint(theta, phiMax, -0.022));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return new THREE.TubeGeometry(curve, segments * 2, tubeRadius, 12, true);
}

/**
 * Builds a precision curved racing stripe ribbon (or pinstripe) hugging the shell crown
 * from the forehead brow (+Z) over the top (+Y) to the rear nape (-Z).
 */
export function createStripeRibbonGeometry(
  halfWidthX: number,
  centerOffsetX = 0,
  radialOffset = 0.0035,
  samples = 84
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Trace from front brow (phi = +phiFront, theta = 0) through crown (phi = 0) to back nape (phi = phiBack, theta = PI)
  const phiFront = getHelmetPhiMax(0);
  const phiBack = getHelmetPhiMax(Math.PI);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples; // 0 = front brow, 1 = rear nape
    // Signed polar sweep: +phiFront -> 0 -> -phiBack
    const s = phiFront * (1 - t) - phiBack * t;
    const thetaCenter = s >= 0 ? 0 : Math.PI;
    const phi = Math.abs(s);

    const center = evalShellPoint(thetaCenter, phi, radialOffset);
    const normal = evalShellNormal(thetaCenter, phi);

    // Offset sideways along X while projecting back slightly onto curvature
    const leftX = centerOffsetX - halfWidthX;
    const rightX = centerOffsetX + halfWidthX;

    // Curvature drop in radial direction for chord width
    const dropL = -0.5 * leftX * leftX * 0.45;
    const dropR = -0.5 * rightX * rightX * 0.45;

    const pL = center.clone().addScaledVector(normal, dropL);
    pL.x = leftX;
    const pR = center.clone().addScaledVector(normal, dropR);
    pR.x = rightX;

    positions.push(pL.x, pL.y, pL.z);
    positions.push(pR.x, pR.y, pR.z);
    uvs.push(0, t, 1, t);
  }

  for (let i = 0; i < samples; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c);
    indices.push(b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the contoured curved polycarbonate visor shield wrapping across the open face.
 */
export function createVisorShieldGeometry(
  uSegs = 56,
  vSegs = 24
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const maxTheta = 0.46 * Math.PI;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = top brow edge, 1 = bottom visor lip
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = (u * 2 - 1) * maxTheta;
      const edgeFade = Math.cos((theta / maxTheta) * (Math.PI * 0.5));

      // Top edge seats neatly just above the forehead brow line
      const phiTop = getHelmetPhiMax(theta) - 0.075 * edgeFade;
      // Bottom edge sweeps down over the eyes and curves up gracefully to the side pivots
      const phiBot = phiTop + 0.34 * Math.PI * (0.28 + 0.72 * Math.pow(edgeFade, 0.85));

      const phi = phiTop + v * (phiBot - phiTop);

      // Gentle bubble curvature pushing forward away from nose/brow
      const bubbleOut =
        0.042 +
        0.065 * Math.pow(edgeFade, 1.1) * Math.sin(v * Math.PI * 0.75 + 0.25);

      const pt = evalShellPoint(theta, phi, bubbleOut);
      // Keep visor sides smoothly tucked into the side pivot discs
      pt.x *= 1.015;
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;

      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the top rubber/trim gasket strip along the upper edge of the visor.
 */
export function createVisorBrowTrimGeometry(segments = 48): THREE.BufferGeometry {
  const maxTheta = 0.46 * Math.PI;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const theta = (u * 2 - 1) * maxTheta;
    const edgeFade = Math.cos((theta / maxTheta) * (Math.PI * 0.5));
    const phiTop = getHelmetPhiMax(theta) - 0.075 * edgeFade;
    const bubbleOut = 0.044 + 0.018 * edgeFade;
    const pt = evalShellPoint(theta, phiTop, bubbleOut);
    pt.x *= 1.015;
    pts.push(pt);
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return new THREE.TubeGeometry(curve, segments, 0.014, 8, false);
}

/**
 * Builds sculpted interior cheek pad cushions (left or right side).
 */
export function createCheekPadGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.28, 24, 18);
  geo.scale(0.42, 1.05, 0.92);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    // Flatten outer face so it hugs the shell wall, keep inner face plump
    if (side * x > 0) {
      pos.setX(i, x * 0.45);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the plush rear neck roll cushion sitting inside the nape rim.
 */
export function createNeckRollGeometry(segments = 64): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const startTheta = 0.46 * Math.PI;
  const endTheta = Math.PI;
  // Sweep from right ear around back nape to left ear
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = startTheta + t * (2 * Math.PI - 2 * startTheta);
    const wrappedTheta = theta > Math.PI ? theta - 2 * Math.PI : theta;
    const phiMax = getHelmetPhiMax(wrappedTheta);
    const pt = evalShellPoint(wrappedTheta, phiMax - 0.04, -0.09);
    pts.push(pt);
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return new THREE.TubeGeometry(curve, segments, 0.068, 12, false);
}

/**
 * Builds a classic leather chin strap hanging cleanly beneath the cheek flaps.
 */
export function createChinStrapGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.68, -0.45, 0.24),
    new THREE.Vector3(-0.56, -0.78, 0.22),
    new THREE.Vector3(-0.24, -1.03, 0.2),
    new THREE.Vector3(0.0, -1.07, 0.19),
    new THREE.Vector3(0.24, -1.03, 0.2),
    new THREE.Vector3(0.56, -0.78, 0.22),
    new THREE.Vector3(0.68, -0.45, 0.24),
  ]);
  return new THREE.TubeGeometry(curve, 48, 0.024, 8, false);
}

/**
 * Builds the raised shield emblem shape for the Atelier Crest badge.
 */
export function createCrestShieldGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.065);
  shape.lineTo(0.056, 0.025);
  shape.lineTo(0.042, -0.045);
  shape.lineTo(0, -0.072);
  shape.lineTo(-0.042, -0.045);
  shape.lineTo(-0.056, 0.025);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}
