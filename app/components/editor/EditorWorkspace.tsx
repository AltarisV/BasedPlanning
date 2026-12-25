'use client';

import React, { useEffect, useRef, useState } from 'react';
import { moveViewport } from '@/src/editor/Interaction';
import { updateViewport } from '@/src/model/state';
import type { AppState, MeasurePoint } from '@/src/model/types';
import { useSvgPointerHandlers } from '../../hooks';
import { SCALE, VIEWBOX_SIZE } from '../constants/editor';
import CanvasLabels from './CanvasLabels';
import EditorToolbarFull from './EditorToolbarFull';
import SvgCanvas from './SvgCanvas';

interface Props extends Omit<React.ComponentProps<typeof EditorToolbarFull>, 'onZoomIn' | 'onZoomOut' | 'onResetView'> {
  measurePoints: MeasurePoint[];
  setMeasurePoints: React.Dispatch<React.SetStateAction<MeasurePoint[]>>;
  updateState: (state: AppState, recordInHistory?: boolean) => void;
}

// Keep live gesture previews local. Side panels, undo and autosave see only completed actions.
export default function EditorWorkspace({ measurePoints, setMeasurePoints, updateState, ...toolbar }: Props) {
  const { appState, toolMode } = toolbar;
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { preview, handleSvgPointerDown, handleSvgPointerMove, handleSvgPointerUp, handleSvgPointerCancel } =
    useSvgPointerHandlers({ appState, svgRef, toolMode, setMeasurePoints, updateState });
  const view = preview?.state ?? appState;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const screenScale = Math.min(size.width, size.height) / VIEWBOX_SIZE;
  const zoomBy = (delta: number) => {
    const room = appState.rooms.find(r => r.id === appState.selectedRoomIds[0]);
    const object = appState.placedObjects?.find(p => p.id === appState.selectedObjectId);
    const def = object && appState.objectDefs?.find(d => d.id === object.defId);
    const item = object ?? room;
    const anchor = item ? {
      x: appState.panX + appState.zoom * SCALE * (item.xCm + (item.widthCm ?? def?.widthCm ?? 0) / 2),
      y: appState.panY + appState.zoom * SCALE * (item.yCm + (item.heightCm ?? def?.heightCm ?? 0) / 2),
    } : { x: VIEWBOX_SIZE / 2, y: VIEWBOX_SIZE / 2 };
    updateState(moveViewport(appState, anchor, anchor, appState.zoom + delta), false);
  };

  return (
    <div className="@container flex-1 bg-white overflow-hidden flex flex-col">
      <EditorToolbarFull
        {...toolbar}
        appState={view}
        onZoomIn={() => zoomBy(0.2)}
        onZoomOut={() => zoomBy(-0.2)}
        onResetView={() => updateState(updateViewport(appState, 50, 50, 1), false)}
      />
      <div className="relative flex-1 min-h-0 overflow-hidden select-none">
        <SvgCanvas
          appState={view}
          svgRef={svgRef}
          screenScale={screenScale}
          dragState={preview?.drag ?? null}
          snap={preview?.snap ?? null}
          measurePoints={measurePoints}
          measureDistance={toolbar.measureDistance}
          toolMode={toolMode}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerCancel}
        />
        {screenScale > 0 && <CanvasLabels state={view} size={size} screenScale={screenScale} />}
      </div>
    </div>
  );
}
