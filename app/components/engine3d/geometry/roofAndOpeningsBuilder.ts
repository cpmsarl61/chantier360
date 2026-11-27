import * as THREE from 'three';

export type BuildingEnvelopeConfig = {
  width: number;
  depth: number;
  wallHeight: number;
  roofPitchDeg?: number;
  progress: number;
  phase?: string;
};

export function buildRoofAndOpeningsGroup(cfg: BuildingEnvelopeConfig): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BIM_Roof_And_Openings';

  const isCompleted =
    cfg.progress >= 0.99 ||
    cfg.phase === 'RECEPTION' ||
    cfg.phase === 'FINITIONS';

  if (!isCompleted && cfg.progress < 0.85) {
    return group;
  }

  const w = Math.max(cfg.width, 4);
  const d = Math.max(cfg.depth, 4);
  const h = Math.max(cfg.wallHeight, 2.8);
  const pitchRad = THREE.MathUtils.degToRad(cfg.roofPitchDeg ?? 18);
  const overhang = 0.45;
  const roofThickness = 0.22;

  const halfDepth = d / 2 + overhang;
  const slopeRun = halfDepth;
  const slopeLength = slopeRun / Math.cos(pitchRad);
  const ridgeRise = Math.tan(pitchRad) * slopeRun;

  const roofMat = new THREE.MeshStandardMaterial({
    color: isCompleted ? 0x334155 : 0x475569,
    roughness: 0.65,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.4,
  });

  const slopeGeo = new THREE.BoxGeometry(w + overhang * 2, roofThickness, slopeLength);

  const leftSlope = new THREE.Mesh(slopeGeo, roofMat);
  leftSlope.position.set(0, h + ridgeRise / 2, -slopeRun / 2);
  leftSlope.rotation.x = pitchRad;
  leftSlope.castShadow = true;
  leftSlope.receiveShadow = true;

  const rightSlope = new THREE.Mesh(slopeGeo, roofMat);
  rightSlope.position.set(0, h + ridgeRise / 2, slopeRun / 2);
  rightSlope.rotation.x = -pitchRad;
  rightSlope.castShadow = true;
  rightSlope.receiveShadow = true;

  const ridgeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w + overhang * 2 + 0.1, roofThickness + 0.06, 0.35),
    ridgeMat
  );
  ridgeMesh.position.set(0, h + ridgeRise + roofThickness * 0.4, 0);
  ridgeMesh.castShadow = true;

  group.add(leftSlope, rightSlope, ridgeMesh);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55, metalness: 0.1 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.1,
    metalness: 0.1,
    transmission: 0.65,
    transparent: true,
    opacity: 0.75,
  });

  const doorW = 1.1;
  const doorH = 2.15;
  const doorGroup = new THREE.Group();
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.14, doorH + 0.08, 0.24), frameMat);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.08), doorMat);
  doorLeaf.position.z = 0.06;
  doorGroup.add(doorFrame, doorLeaf);
  doorGroup.position.set(-w * 0.2, doorH / 2, d / 2 + 0.04);
  doorGroup.castShadow = true;
  group.add(doorGroup);

  const winW = 1.4;
  const winH = 1.2;
  const winY = 1.65;
  const cols = Math.max(2, Math.floor((w - 2) / 2.6));

  for (let i = 0; i < cols; i++) {
    const ratio = cols === 1 ? 0.5 : i / (cols - 1);
    const xPos = -w / 2 + 1.4 + ratio * Math.max(0.5, w - 2.8);
    if (Math.abs(xPos - (-w * 0.2)) < 1.1) continue;

    for (const side of [-1, 1]) {
      const winGroup = new THREE.Group();
      const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.22, 0.08, 0.28), frameMat);
      sill.position.y = -winH / 2 - 0.04;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.04), glassMat);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, winH, 0.12), frameMat);
      winGroup.add(sill, pane, mullion);
      winGroup.position.set(xPos, winY, side * (d / 2 + 0.03));
      group.add(winGroup);
    }
  }

  return group;
}
