"use client";
import React from 'react';
import { Html } from '@react-three/drei';

export type SelectableSceneItem = {
  id: string;
  label: string;
  subtitle?: string;
  position: [number, number, number];
};

type Props = {
  items: SelectableSceneItem[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

export default function SelectionLabels({ items, selectedId, onSelect }: Props) {
  const activeItem = items.find((item) => item.id === selectedId) ?? null;

  return (
    <group name="ClickOnlySceneLabels">
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <group
            key={item.id}
            position={item.position}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(isSelected ? null : item.id);
            }}
          >
            <mesh visible={false}>
              <boxGeometry args={[1.4, 1.4, 1.4]} />
            </mesh>

            {isSelected && activeItem && (
              <Html center distanceFactor={14} style={{ pointerEvents: 'none' }}>
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.92)',
                    color: '#ffffff',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 6px 18px rgba(0,0,0,0.28)',
                    border: '1px solid rgba(255,255,255,0.18)',
                  }}
                >
                  <div>{activeItem.label}</div>
                  {activeItem.subtitle && (
                    <div style={{ fontSize: '10px', opacity: 0.8, fontWeight: 400 }}>
                      {activeItem.subtitle}
                    </div>
                  )}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
