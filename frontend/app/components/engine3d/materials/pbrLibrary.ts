import * as THREE from 'three';
import { MaterialPreset, VarianceStatus5D } from '../types/bim.types';

export type ViewportColorMode = 'pbr' | '4d_schedule' | '5d_cost';

function createProceduralNoiseTexture(scale = 32, contrast = 0.25): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const val = 128 + (Math.random() - 0.5) * 255 * contrast;
    const clamped = Math.max(0, Math.min(255, val));
    data[i * 4] = clamped;
    data[i * 4 + 1] = clamped;
    data[i * 4 + 2] = clamped;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(scale, scale);
  tex.needsUpdate = true;
  return tex;
}

const grainMap = typeof document !== 'undefined' ? createProceduralNoiseTexture(12, 0.35) : undefined;

const VARIANCE_COLORS: Record<VarianceStatus5D, string> = {
  completed_on_budget: '#10b981', // Vert émeraude : achevé & dans le budget
  in_progress_ok: '#3b82f6',      // Bleu : en cours conforme
  delayed: '#f59e0b',             // Ambre/Orange : retard planning 4D
  over_budget: '#ef4444',         // Rouge : dépassement coût 5D
  not_started: '#64748b',         // Gris ardoise : non démarré
};

export function getPBRMaterial(
  preset: MaterialPreset,
  progress: number,
  clippingPlanes: THREE.Plane[] = [],
  xrayMode = false,
  selected = false,
  colorMode: ViewportColorMode = 'pbr',
  varianceStatus: VarianceStatus5D = 'in_progress_ok'
): THREE.MeshPhysicalMaterial {
  const isInProgress = progress > 0 && progress < 100;

  if (colorMode !== 'pbr') {
    const statusColor = VARIANCE_COLORS[varianceStatus] || '#3b82f6';
    return new THREE.MeshPhysicalMaterial({
      color: statusColor,
      roughness: 0.45,
      metalness: 0.1,
      clippingPlanes,
      clipShadows: true,
      side: THREE.DoubleSide,
      transparent: xrayMode || progress < 100,
      opacity: xrayMode ? 0.25 : progress <= 0 ? 0.22 : progress < 100 ? 0.82 : 0.96,
      emissive: selected ? new THREE.Color('#ffffff') : new THREE.Color(statusColor),
      emissiveIntensity: selected ? 0.35 : 0.12,
    });
  }

  const configs: Record<MaterialPreset, THREE.MeshPhysicalMaterialParameters> = {
    concrete_raw: {
      color: '#9ca3af',
      roughness: 0.88,
      metalness: 0.04,
      bumpMap: grainMap,
      bumpScale: 0.025,
    },
    concrete_smooth: {
      color: '#cbd5e1',
      roughness: 0.42,
      metalness: 0.06,
      clearcoat: 0.12,
      clearcoatRoughness: 0.35,
    },
    brick_masonry: {
      color: '#9a6b56',
      roughness: 0.92,
      metalness: 0.02,
      bumpMap: grainMap,
      bumpScale: 0.045,
    },
    steel_structural: {
      color: '#334155',
      roughness: 0.28,
      metalness: 0.86,
      clearcoat: 0.25,
    },
    plaster_interior: {
      color: '#f8fafc',
      roughness: 0.72,
      metalness: 0.0,
    },
    tile_floor: {
      color: '#e2e8f0',
      roughness: 0.2,
      metalness: 0.04,
      clearcoat: 0.5,
      clearcoatRoughness: 0.12,
    },
    glass_architectural: {
      color: '#7dd3fc',
      roughness: 0.06,
      metalness: 0.1,
      transmission: 0.76,
      transparent: true,
      opacity: 0.82,
      ior: 1.5,
    },
    earth_excavation: {
      color: '#784b2a',
      roughness: 0.98,
      metalness: 0.0,
      bumpMap: grainMap,
      bumpScale: 0.07,
    },
    roof_metal: {
      color: '#475569',
      roughness: 0.35,
      metalness: 0.78,
      clearcoat: 0.18,
    },
    wood_joinery: {
      color: '#7c4a2d',
      roughness: 0.55,
      metalness: 0.02,
      bumpMap: grainMap,
      bumpScale: 0.015,
    },
  };

  const base = configs[preset] || configs.concrete_raw;
  const forceTransparent = xrayMode || isInProgress || Boolean(base.transparent);

  return new THREE.MeshPhysicalMaterial({
    ...base,
    clippingPlanes,
    clipShadows: true,
    side: THREE.DoubleSide,
    transparent: forceTransparent,
    opacity: xrayMode ? 0.22 : isInProgress ? 0.76 : (base.opacity ?? 1),
    emissive: selected
      ? new THREE.Color('#2563eb')
      : isInProgress
        ? new THREE.Color('#d97706')
        : new THREE.Color('#000000'),
    emissiveIntensity: selected ? 0.32 : isInProgress ? 0.14 : 0,
  });
}
