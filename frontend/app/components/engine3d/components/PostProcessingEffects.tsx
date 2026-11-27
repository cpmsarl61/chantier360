"use client";
import React from 'react';
import { EffectComposer, N8AO, ToneMapping, SMAA } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

export function PostProcessingEffects() {
  return (
    <EffectComposer multisampling={0}>
      <N8AO aoRadius={1.6} intensity={1.5} distanceFalloff={0.8} />
      <SMAA />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
