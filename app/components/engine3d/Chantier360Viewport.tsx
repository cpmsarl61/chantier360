"use client";
import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildRoofAndOpeningsGroup } from "./geometry/roofAndOpeningsBuilder";
import { Canvas } from '@react-three/fiber';
import {
  OrbitControls,
  Grid,
  GizmoHelper,
  GizmoViewport,
  TransformControls,
  Html,
} from '@react-three/drei';
import { StudioLighting } from './components/StudioLighting';
import { PostProcessingEffects } from './components/PostProcessingEffects';
import { MachineryMesh } from './components/MachineryMesh';
import {
  buildParametricWallGeometry,
  buildExtrudedPolygonGeometry,
  getPolygonCentroid,
} from './geometry/parametricBuilder';
import { getPBRMaterial, ViewportColorMode } from './materials/pbrLibrary';
import { ConstructionProject3D, WallElement, Bim4D5DMetadata } from './types/bim.types';
import { money } from '../project-types';

export interface Selected3DItem {
  id: string;
  label: string;
  kind: 'wall' | 'room' | 'slab' | 'column' | 'equipment';
  progress: number;
  dimensions?: string;
  bim4d5d?: Bim4D5DMetadata;
}

function WallMesh({
  wall,
  elevation,
  clippingPlanes,
  xrayMode,
  colorMode,
  isSelected,
  onSelectWall,
}: {
  wall: WallElement;
  elevation: number;
  clippingPlanes: THREE.Plane[];
  xrayMode: boolean;
  colorMode: ViewportColorMode;
  isSelected: boolean;
  onSelectWall: (wall: WallElement, mesh: THREE.Mesh) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => buildParametricWallGeometry(wall), [wall]);
  const material = useMemo(
    () =>
      getPBRMaterial(
        wall.material,
        wall.progress,
        clippingPlanes,
        xrayMode,
        isSelected,
        colorMode,
        wall.bim4d5d.varianceStatus
      ),
    [wall.material, wall.progress, clippingPlanes, xrayMode, isSelected, colorMode, wall.bim4d5d.varianceStatus]
  );

  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const midX = (wall.start[0] + wall.end[0]) / 2;
  const midZ = (wall.start[1] + wall.end[1]) / 2;
  const angleY = -Math.atan2(dz, dx);

  const effectiveHeight =
    wall.progress <= 0 ? 0.06 : wall.height * Math.max(0.15, Math.min(1, wall.progress / 100));

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      position={[midX, elevation + effectiveHeight / 2, midZ]}
      rotation={[0, angleY, 0]}
      castShadow
      receiveShadow
      onClick={(e) => {
        e.stopPropagation();
        if (meshRef.current) onSelectWall(wall, meshRef.current);
      }}
    />
  );
}

export function Chantier360Viewport({
  project3D,
  simulatedProgress,
  onSimulatedProgressChange,
}: {
  project3D: ConstructionProject3D;
  simulatedProgress?: number;
  onSimulatedProgressChange?: (val: number | undefined) => void;
}) {
  const [cutHeight, setCutHeight] = useState<number>(2.4);
  const [enableCut, setEnableCut] = useState<boolean>(false);
  const [xrayMode, setXrayMode] = useState<boolean>(false);
  const [showRoomLabels, setShowRoomLabels] = useState<boolean>(false);
  const [sunHour, setSunHour] = useState<number>(14);
  const [snapGrid, setSnapGrid] = useState<boolean>(true);
  const [colorMode, setColorMode] = useState<ViewportColorMode>('pbr');
  const [selected, setSelected] = useState<Selected3DItem | null>(null);
  const [selectedObj, setSelectedObj] = useState<THREE.Object3D | null>(null);

  const clippingPlanes = useMemo(() => {
    if (!enableCut) return [];
    return [new THREE.Plane(new THREE.Vector3(0, -1, 0), cutHeight)];
  }, [enableCut, cutHeight]);

  return (
    <div
      className="pj-bim-studio"
      style={{
        position: 'relative',
        width: '100%',
        height: '710px',
        background: '#090d16',
        borderRadius: '12px',
        overflow: 'hidden',
        border: '1px solid #1e293b',
      }}
    >
      {/* Barre d'outils BIM 3D / 4D / 5D (Approche BEXEL Manager + Maxon) */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          right: 12,
          zIndex: 10,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '10px',
          background: 'rgba(15, 23, 42, 0.94)',
          backdropFilter: 'blur(8px)',
          padding: '10px 14px',
          borderRadius: '10px',
          border: '1px solid #334155',
          color: '#f1f5f9',
          fontSize: '12px',
        }}
      >
        <div>
          <strong style={{ color: '#fbbf24' }}>{project3D.projectName}</strong>
          <span style={{ marginLeft: 8, color: '#94a3b8' }}>
            Réel : <b>{project3D.globalProgress}%</b> / Prévu : <b>{project3D.plannedProgressAtDate}%</b>
          </span>
        </div>

        {/* Sélecteur de Mode Visuel : 3D PBR | 4D Planning | 5D Coûts */}
        <div style={{ display: 'flex', gap: 4, background: '#1e293b', padding: 3, borderRadius: 6 }}>
          {(
            [
              ['pbr', '3D PBR Réaliste'],
              ['4d_schedule', '4D Prévu vs Réel'],
              ['5d_cost', '5D Contrôle Coûts'],
            ] as [ViewportColorMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setColorMode(mode)}
              style={{
                background: colorMode === mode ? '#f59e0b' : 'transparent',
                color: colorMode === mode ? '#0f172a' : '#cbd5e1',
                fontWeight: colorMode === mode ? 700 : 500,
                border: 'none',
                borderRadius: 4,
                padding: '3px 8px',
                cursor: 'pointer',
                fontSize: '11px',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Simulation Chronologique 4D (A -> Z) */}
        {onSimulatedProgressChange && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>Timeline 4D :</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={simulatedProgress ?? project3D.globalProgress}
              onChange={(e) => onSimulatedProgressChange(Number(e.target.value))}
              style={{ width: 85, accentColor: '#f59e0b' }}
            />
            {simulatedProgress !== undefined && (
              <button
                type="button"
                onClick={() => onSimulatedProgressChange(undefined)}
                style={{
                  background: '#334155',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 4,
                  padding: '2px 6px',
                  cursor: 'pointer',
                }}
              >
                Réel
              </button>
            )}
          </label>
        )}

        {/* Coupe Intérieure (Plan) */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={enableCut}
            onChange={(e) => setEnableCut(e.target.checked)}
            style={{ accentColor: '#f59e0b' }}
          />
          <span>Coupe Intérieure</span>
        </label>

        {enableCut && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span>{cutHeight.toFixed(1)}m</span>
            <input
              type="range"
              min={0.6}
              max={6.0}
              step={0.2}
              value={cutHeight}
              onChange={(e) => setCutHeight(parseFloat(e.target.value))}
              style={{ width: 75, accentColor: '#f59e0b' }}
            />
          </label>
        )}

        <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={xrayMode}
            onChange={(e) => setXrayMode(e.target.checked)}
            style={{ accentColor: '#38bdf8' }}
          />
          <span>Rayons X</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showRoomLabels}
            onChange={(e) => setShowRoomLabels(e.target.checked)}
            style={{ accentColor: '#22c55e' }}
          />
          <span>Pièces</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={snapGrid}
            onChange={(e) => setSnapGrid(e.target.checked)}
            style={{ accentColor: '#a855f7' }}
          />
          <span>Snap 0.25m</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span>Soleil {sunHour}h</span>
          <input
            type="range"
            min={7}
            max={18}
            step={1}
            value={sunHour}
            onChange={(e) => setSunHour(parseInt(e.target.value, 10))}
            style={{ width: 65, accentColor: '#f59e0b' }}
          />
        </label>
      </div>

      {/* Légende analytique 4D / 5D si mode actif */}
      {colorMode !== 'pbr' && (
        <div
          style={{
            position: 'absolute',
            top: 64,
            left: 12,
            zIndex: 10,
            display: 'flex',
            gap: '10px',
            background: 'rgba(15, 23, 42, 0.9)',
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid #334155',
            fontSize: '11px',
            color: '#e2e8f0',
          }}
        >
          <span><b style={{ color: '#10b981' }}>●</b> Achevé & conforme</span>
          <span><b style={{ color: '#3b82f6' }}>●</b> En cours conforme</span>
          <span><b style={{ color: '#f59e0b' }}>●</b> Retard 4D (Prévu &gt; Réel)</span>
          <span><b style={{ color: '#ef4444' }}>●</b> Dépassement Coût 5D</span>
          <span><b style={{ color: '#64748b' }}>●</b> Non démarré</span>
        </div>
      )}

      {/* Inspecteur BIM 3D + 4D + 5D au clic sur un composant (Style BEXEL Manager) */}
      {selected && (
        <div
          style={{
            position: 'absolute',
            bottom: 14,
            left: 14,
            zIndex: 10,
            background: 'rgba(15, 23, 42, 0.96)',
            border: '1px solid #3b82f6',
            borderRadius: '10px',
            padding: '12px 16px',
            color: '#f8fafc',
            fontSize: '12px',
            minWidth: '300px',
            maxWidth: '360px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <strong style={{ color: '#60a5fa', fontSize: '13px' }}>{selected.label}</strong>
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setSelectedObj(null);
              }}
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 16 }}
            >
              ×
            </button>
          </div>

          {selected.dimensions && (
            <div style={{ color: '#94a3b8', marginBottom: 6 }}>{selected.dimensions}</div>
          )}

          {selected.bim4d5d && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #334155', paddingTop: 6 }}>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                IFC : <code>{selected.bim4d5d.ifcClass}</code> · GUID : <code>{selected.bim4d5d.ifcGlobalId}</code>
              </div>
              <div>
                <strong>4D Planning :</strong> {selected.bim4d5d.taskTitle}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Prévu : <b>{selected.bim4d5d.plannedProgress}%</b></span>
                <span>Réel : <b style={{ color: selected.bim4d5d.actualProgress < selected.bim4d5d.plannedProgress ? '#fbbf24' : '#34d399' }}>{selected.bim4d5d.actualProgress}%</b></span>
              </div>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                Dates : {selected.bim4d5d.plannedStart} → {selected.bim4d5d.plannedEnd}
              </div>

              <div style={{ borderTop: '1px solid #334155', marginTop: 4, paddingTop: 4 }}>
                <strong>5D Coûts ({selected.bim4d5d.budgetLineTitle}) :</strong>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Budget prévu (BAC) :</span>
                  <b>{money(selected.bim4d5d.plannedCostGNF)}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Valeur acquise (EV) :</span>
                  <b>{money(selected.bim4d5d.earnedValueGNF)}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Coût réel (AC) :</span>
                  <b style={{ color: selected.bim4d5d.actualCostGNF > selected.bim4d5d.plannedCostGNF ? '#f87171' : '#34d399' }}>
                    {money(selected.bim4d5d.actualCostGNF)}
                  </b>
                </div>
              </div>
            </div>
          )}

          <div style={{ marginTop: 6, fontSize: '11px', color: '#38bdf8' }}>
            Gizmo XYZ actif ({snapGrid ? 'Magnétisme 0.25 m' : 'Libre'})
          </div>
        </div>
      )}

      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{
          antialias: true,
          localClippingEnabled: true,
          powerPreference: 'high-performance',
        }}
        camera={{ position: [22, 17, 22], fov: 42, near: 0.1, far: 500 }}
        onPointerMissed={() => {
          setSelected(null);
          setSelectedObj(null);
        }}
      >
        <StudioLighting sunHour={sunHour} />

        {project3D?.siteConfig?.includeRoads && Array.isArray(project3D?.siteConfig?.roads) && project3D?.siteConfig.roads.map((r: any) => {
          const rLen = Math.max(5, Number(r.length || 100));
          const rWid = Math.max(2, Number(r.width || 7));
          const rx = Number(r.x || 0);
          const rz = Number(r.z || 0);
          const rotY = ((Number(r.rotationDeg || 0) * Math.PI) / 180);
          const surfColor =
            r.surface === "CONCRETE" ? "#94a3b8" :
            r.surface === "LATERITE" ? "#b45309" :
            r.surface === "PAVED" ? "#64748b" : "#1e293b";
          return (
            <group key={r.id} position={[rx, 0.02, rz]} rotation={[0, rotY, 0]}>
              <mesh receiveShadow>
                <boxGeometry args={[rLen, 0.08, rWid]} />
                <meshStandardMaterial color={surfColor} roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.045, 0]} receiveShadow>
                <boxGeometry args={[rLen, 0.015, rWid]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.6} transparent opacity={0.14} />
              </mesh>
              <mesh key="road-center-line" position={[0, 0.05, 0]} receiveShadow>
                <boxGeometry args={[rLen * 0.92, 0.02, Math.max(0.12, rWid * 0.04)]} />
                <meshStandardMaterial color="#facc15" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.06, rWid / 2 + 0.15]} receiveShadow>
                <boxGeometry args={[rLen, 0.12, 0.3]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.06, -(rWid / 2 + 0.15)]} receiveShadow>
                <boxGeometry args={[rLen, 0.12, 0.3]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
              </mesh>
              {r.intersectionType && r.intersectionType !== "NONE" && Array.from({ length: Math.max(1, Number(r.intersectionCount || 1)) }).map((_, idx) => {
                const offsetX = -rLen / 2 + ((idx + 1) * rLen) / (Math.max(1, Number(r.intersectionCount || 1)) + 1);
                return r.intersectionType === "ROUNDABOUT" ? (
                  <group key={"int-" + idx} position={[offsetX, 0.06, 0]}>
                    <mesh receiveShadow>
                      <cylinderGeometry args={[rWid * 1.35, rWid * 1.5, 0.16, 28]} />
                      <meshStandardMaterial color="#475569" roughness={0.85} />
                    </mesh>
                    <mesh position={[0, 0.14, 0]}>
                      <cylinderGeometry args={[rWid * 0.65, rWid * 0.75, 0.16, 24]} />
                      <meshStandardMaterial color="#15803d" roughness={0.95} />
                    </mesh>
                  </group>
                ) : (
                  <mesh key={"int-" + idx} position={[offsetX, 0.04, 0]} receiveShadow>
                    <boxGeometry args={[rWid * 1.4, 0.09, rWid * (r.intersectionType === "CROSS" ? 2.4 : 1.6)]} />
                    <meshStandardMaterial color={surfColor} roughness={0.88} />
                  </mesh>
                );
              })}
              {r.hasBridge && Array.from({ length: Math.max(1, Number(r.bridgeCount || 1)) }).map((_, bIdx) => {
                const bx = -rLen / 2 + ((bIdx + 1) * rLen) / (Math.max(1, Number(r.bridgeCount || 1)) + 1);
                const span = Math.min(24, Math.max(8, rLen / 4));
                return (
                  <group key={"brg-" + bIdx} position={[bx, 0.45, 0]}>
                    <mesh castShadow receiveShadow>
                      <boxGeometry args={[span, 0.35, rWid + 1.2]} />
                      <meshStandardMaterial color="#64748b" roughness={0.8} />
                    </mesh>
                    <mesh position={[0, 0.25, (rWid + 1.2) / 2 - 0.1]} castShadow>
                      <boxGeometry args={[span, 0.18, 0.15]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
                    </mesh>
                    <mesh position={[0, 0.25, -((rWid + 1.2) / 2 - 0.1)]} castShadow>
                      <boxGeometry args={[span, 0.18, 0.15]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
                    </mesh>
                    {[-span * 0.35, span * 0.35].map((px, pIdx) => (
                      <mesh key={"pil-" + pIdx} position={[px, -0.5, 0]} castShadow receiveShadow>
                        <boxGeometry args={[0.9, 1.1, rWid + 0.6]} />
                        <meshStandardMaterial color="#475569" roughness={0.9} />
                      </mesh>
                    ))}
                  </group>
                );
              })}
            </group>
          );
        })}

        {Array.isArray(project3D?.siteConfig?.otherComponents) && project3D?.siteConfig.otherComponents.map((c: any) => (
          <mesh
            key={c.id}
            position={[Number(c.x || 0), 0.35, Number(c.z || 0)]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[Math.max(0.5, Number(c.width || 6)), 0.7, Math.max(0.4, Number(c.depth || 1))]} />
            <meshStandardMaterial
              color={c.kind === "DRAINAGE" ? "#38bdf8" : c.kind === "YARD" ? "#a8a29e" : "#78716c"}
              roughness={0.85}
            />
          </mesh>
        ))}


        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <planeGeometry args={[140, 140]} />
          <meshStandardMaterial color="#3f362c" roughness={0.96} />
        </mesh>

        <Grid
          position={[0, 0.005, 0]}
          args={[120, 120]}
          cellSize={1}
          cellThickness={0.5}
          cellColor="#475569"
          sectionSize={5}
          sectionThickness={1.2}
          sectionColor="#94a3b8"
          fadeDistance={85}
        />

        {selectedObj && (
          <TransformControls
            object={selectedObj}
            mode="translate"
            translationSnap={snapGrid ? 0.25 : null}
          />
        )}

        <group>
          {project3D.levels.map((level) => {
            if (level.slabProgress <= 0) return null;
            const slabGeo = buildExtrudedPolygonGeometry(level.slabPolygon, level.slabThickness);
            const slabMat = getPBRMaterial(
              level.id.includes('toit') ? 'roof_metal' : 'concrete_smooth',
              level.slabProgress,
              clippingPlanes,
              xrayMode,
              selected?.id === level.id,
              colorMode,
              level.slabBim4d5d.varianceStatus
            );

            return (
              <group key={level.id}>
                <mesh
                  geometry={slabGeo}
                  material={slabMat}
                  position={[0, level.elevation, 0]}
                  receiveShadow
                  castShadow
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelected({
                      id: level.id,
                      label: level.name,
                      kind: 'slab',
                      progress: level.slabProgress,
                      bim4d5d: level.slabBim4d5d,
                    });
                    setSelectedObj(e.object);
                  }}
                />

                {level.columns.map((col) => {
                  if (col.progress <= 0) return null;
                  const h = col.height * Math.max(0.2, col.progress / 100);
                  const mat = getPBRMaterial(
                    col.material,
                    col.progress,
                    clippingPlanes,
                    xrayMode,
                    selected?.id === col.id,
                    colorMode,
                    col.bim4d5d.varianceStatus
                  );
                  return (
                    <mesh
                      key={col.id}
                      position={[col.position[0], level.elevation + level.slabThickness + h / 2, col.position[1]]}
                      material={mat}
                      castShadow
                      receiveShadow
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected({
                          id: col.id,
                          label: `Poteau structurel (${col.id})`,
                          kind: 'column',
                          progress: col.progress,
                          dimensions: `Section ${col.width}m × ${col.depth}m · H ${col.height}m`,
                          bim4d5d: col.bim4d5d,
                        });
                        setSelectedObj(e.object);
                      }}
                    >
                      <boxGeometry args={[col.width, h, col.depth]} />
                    </mesh>
                  );
                })}

                {level.rooms.map((room) => {
                  if (room.progress <= 0) return null;
                  const roomGeo = buildExtrudedPolygonGeometry(room.polygon, 0.03);
                  const roomMat = getPBRMaterial(
                    room.floorMaterial,
                    room.progress,
                    clippingPlanes,
                    false,
                    selected?.id === room.id,
                    colorMode,
                    room.bim4d5d.varianceStatus
                  );
                  const [cx, cz] = getPolygonCentroid(room.polygon);

                  return (
                    <group key={room.id}>
                      <mesh
                        geometry={roomGeo}
                        material={roomMat}
                        position={[0, level.elevation + level.slabThickness + 0.01, 0]}
                        receiveShadow
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected({
                            id: room.id,
                            label: `Pièce : ${room.name}`,
                            kind: 'room',
                            progress: room.progress,
                            dimensions: `Hauteur sous plafond : ${room.ceilingHeight} m`,
                            bim4d5d: room.bim4d5d,
                          });
                        }}
                      />
                      {selected?.id === room.id && (
                          <Html position={[cx, level.elevation + 1.4, cz]} center distanceFactor={22} style={{ pointerEvents: "none" }}>
                          <div
                            style={{
                              background: 'rgba(15, 23, 42, 0.88)',
                              color: '#e2e8f0',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              border: '1px solid rgba(148, 163, 184, 0.35)',
                              whiteSpace: 'nowrap',
                              pointerEvents: 'none',
                            }}
                          >
                            {room.name} ({room.progress}%)
                          </div>
                        </Html>
                      )}
                    </group>
                  );
                })}

                
                {(() => {
                  const maxProg = Math.max(
                    Number(level.slabProgress ?? 0),
                    ...(level.walls || []).map((w: any) => Number(w.progress ?? 0)),
                    ...(level.rooms || []).map((r: any) => Number(r.progress ?? 0))
                  );
                  if (maxProg < 85) return null;
                  const dims = (level.rooms || []).reduce(
                    (acc: { w: number; d: number; h: number }, r: any) => ({
                      w: Math.max(acc.w, Number(r.width ?? 10)),
                      d: Math.max(acc.d, Number(r.depth ?? 8)),
                      h: Math.max(acc.h, Number(r.ceilingHeight ?? 3.2)),
                    }),
                    { w: 12, d: 10, h: 3.2 }
                  );
                  const grp = buildRoofAndOpeningsGroup({
                    width: dims.w,
                    depth: dims.d,
                    wallHeight: dims.h,
                    progress: Math.min(1, maxProg / 100),
                    phase: maxProg >= 99 ? "RECEPTION" : "FINITIONS",
                  });
                  grp.position.y = level.elevation + level.slabThickness;
                  return <primitive object={grp} />;
                })()}

                {level.walls.map((wall) => (
                  <WallMesh
                    key={wall.id}
                    wall={wall}
                    elevation={level.elevation + level.slabThickness}
                    clippingPlanes={clippingPlanes}
                    xrayMode={xrayMode}
                    colorMode={colorMode}
                    isSelected={selected?.id === wall.id}
                    onSelectWall={(w, mesh) => {
                      const len = Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]).toFixed(2);
                      setSelected({
                        id: w.id,
                        label: w.label || (w.isExterior ? 'Mur Extérieur' : 'Cloison Intérieure'),
                        kind: 'wall',
                        progress: w.progress,
                        dimensions: `L: ${len} m × H: ${w.height} m × Ép: ${w.thickness} m`,
                        bim4d5d: w.bim4d5d,
                      });
                      setSelectedObj(mesh);
                    }}
                  />
                ))}
              </group>
            );
          })}

          {project3D.equipments.map((eq) => (
            <MachineryMesh key={eq.id} equipment={eq} showLabels={showRoomLabels} />
          ))}
        </group>

        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.03} enableDamping />

        <GizmoHelper alignment="bottom-right" margin={[65, 65]}>
          <GizmoViewport axisColors={['#ef4444', '#22c55e', '#3b82f6']} labelColor="white" />
        </GizmoHelper>

        <PostProcessingEffects />
      </Canvas>
    </div>
  );
}
