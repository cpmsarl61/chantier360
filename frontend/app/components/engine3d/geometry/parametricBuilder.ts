import * as THREE from 'three';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { WallElement } from '../types/bim.types';

const csgEvaluator = new Evaluator();

export function buildParametricWallGeometry(wall: WallElement): THREE.BufferGeometry {
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const length = Math.max(0.1, Math.hypot(dx, dz));

  const effectiveHeight =
    wall.progress <= 0
      ? 0.06
      : wall.height * Math.max(0.15, Math.min(1, wall.progress / 100));

  const baseWallGeo = new THREE.BoxGeometry(length, effectiveHeight, wall.thickness);
  let wallBrush = new Brush(baseWallGeo);
  wallBrush.updateMatrixWorld();

  if (wall.openings && wall.openings.length > 0 && wall.progress > 25) {
    for (const opening of wall.openings) {
      if (effectiveHeight > opening.offsetY) {
        const holeHeight = Math.min(opening.height, effectiveHeight - opening.offsetY + 0.02);
        if (holeHeight <= 0.05) continue;

        const holeGeo = new THREE.BoxGeometry(
          opening.width,
          holeHeight,
          wall.thickness + 0.12
        );
        const holeBrush = new Brush(holeGeo);

        const localX = -length / 2 + opening.offsetX + opening.width / 2;
        const localY = -effectiveHeight / 2 + opening.offsetY + holeHeight / 2;

        holeBrush.position.set(localX, localY, 0);
        holeBrush.updateMatrixWorld();

        try {
          wallBrush = csgEvaluator.evaluate(wallBrush, holeBrush, SUBTRACTION);
        } catch {
          // Fallback silencieux si géométrie dégénérée
        }
      }
    }
  }

  return wallBrush.geometry;
}

export function buildExtrudedPolygonGeometry(
  polygon: [number, number][],
  thickness: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  polygon.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, thickness),
    bevelEnabled: false,
  });

  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function getPolygonCentroid(polygon: [number, number][]): [number, number] {
  if (!polygon.length) return [0, 0];
  let sx = 0;
  let sz = 0;
  for (const [x, z] of polygon) {
    sx += x;
    sz += z;
  }
  return [sx / polygon.length, sz / polygon.length];
}
