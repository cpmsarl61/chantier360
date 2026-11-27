"use client";
import React from 'react';
import { Environment, ContactShadows, Sky } from '@react-three/drei';

export function StudioLighting({ sunHour = 14 }: { sunHour?: number }) {
  const angle = ((sunHour - 6) / 12) * Math.PI;
  const sunX = Math.cos(angle) * 65;
  const sunY = Math.max(8, Math.sin(angle) * 70);
  const sunZ = 38;

  return (
    <>
      <Sky sunPosition={[sunX, sunY, sunZ]} turbidity={5.5} rayleigh={1.4} />
      <Environment preset="city" environmentIntensity={0.45} />
      <hemisphereLight args={['#dbeafe', '#785a46', 0.45]} />
      <directionalLight
        position={[sunX, sunY, sunZ]}
        intensity={2.4}
        color="#fff7ed"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-near={1}
        shadow-camera-far={180}
        shadow-bias={-0.0004}
      />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.42} scale={110} blur={1.8} far={25} />
    </>
  );
}
