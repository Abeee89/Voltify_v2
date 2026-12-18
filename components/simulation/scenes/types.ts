import type { KeyboardEvent } from 'react';

export interface SceneInteractionProps {
  hazardMode: boolean;
  reducedMotion: boolean;
  onSceneKeyDown?: (event: KeyboardEvent<SVGSVGElement>) => void;
}