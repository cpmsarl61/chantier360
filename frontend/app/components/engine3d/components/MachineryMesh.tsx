"use client";
import React from 'react';
import { Html } from '@react-three/drei';
import { Equipment3D } from '../types/bim.types';

export function MachineryMesh({
  equipment,
  showLabels,
}: {
  equipment: Equipment3D;
  showLabels: boolean;
}) {
  const isYellow = equipment.type === 'excavator' || equipment.type === 'loader';
  const bodyColor = isYellow ? '#eab308' : '#f97316';

  return (
    <group position={equipment.position} rotation={[0, equipment.rotationY, 0]}>
      {/* Châssis / Chenilles */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.6, 0.7, 1.8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} metalness={0.5} />
      </mesh>
      {/* Tourelle / Carrosserie Lovol */}
      <mesh position={[-0.1, 1.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 1.0, 1.65]} />
        <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.3} />
      </mesh>
      {/* Cabine vitrée */}
      <mesh position={[0.45, 2.05, 0.35]} castShadow>
        <boxGeometry args={[1.0, 0.95, 0.85]} />
        <meshPhysicalMaterial color="#38bdf8" roughness={0.1} transmission={0.6} transparent opacity={0.85} />
      </mesh>
      {/* Bras articulé / Godet */}
      <mesh position={[1.55, 1.55, 0]} rotation={[0, 0, -0.45]} castShadow>
        <boxGeometry args={[1.8, 0.28, 0.32]} />
        <meshStandardMaterial color={bodyColor} roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[2.35, 0.65, 0]} rotation={[0, 0, 0.3]} castShadow>
        <boxGeometry args={[0.7, 0.65, 1.3]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.8} />
      </mesh>

      {showLabels && (
        <Html position={[0, 3.1, 0]} center distanceFactor={25} style={{ pointerEvents: "none" }}>
          <div className="px-2 py-1 rounded bg-slate-900/90 text-amber-300 text-[11px] font-medium whitespace-nowrap border border-amber-500/40 shadow">
            {equipment.label}
          </div>
        </Html>
      )}
    </group>
  );
}
