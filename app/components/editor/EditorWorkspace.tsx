'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Plus, Redo2, Undo2, LayoutDashboard } from 'lucide-react';
import { fitViewport } from '@/src/editor/Fit';
import { moveViewport } from '@/src/editor/Interaction';
import { usePlanner } from '../../Planner';
import { useSvgPointerHandlers } from '../../hooks';
import { SCALE, VIEWBOX_SIZE } from '../constants/editor';
import { IconButton } from '../Controls';
import SelectionBar from './SelectionBar';
import CanvasLabels from './CanvasLabels';
import EditorToolbarFull from './EditorToolbarFull';
import SvgCanvas from './SvgCanvas';

export default function EditorWorkspace() {
  const { state, update, mode, points, setPoints, fitRequest, t, tool, open, undo, redo, canUndo, canRedo, saved, mobile, options } = usePlanner();
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { preview, handleSvgPointerDown, handleSvgPointerMove, handleSvgPointerUp, handleSvgPointerCancel } =
    useSvgPointerHandlers({ appState: state, svgRef, toolMode: mode, setMeasurePoints: setPoints, updateState: update,
      options, onModeChange: tool });
  const view = preview?.state ?? state;
  const distance = points.length === 2 ? Math.hypot(points[0].xCm - points[1].xCm, points[0].yCm - points[1].yCm) : null;

  // Measure the actual canvas, including split panels and landscape letterboxing.
  // Never refit on each edit or pointer frame.
  useLayoutEffect(() => {
    const svg = svgRef.current!;
    const measure = () => {
      const {width,height} = svg.getBoundingClientRect();
      setSize(old => old.width === width && old.height === height ? old : {width,height});
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (size.width && size.height) update(s => fitViewport(s,size,VIEWBOX_SIZE),false);
  }, [size,fitRequest,update]);

  const screenScale = Math.min(size.width,size.height) / VIEWBOX_SIZE;
  const zoomBy = (delta: number) => {
    const room = state.rooms.find(r => r.id === state.selectedRoomIds[0]);
    const object = state.placedObjects?.find(p => p.id === state.selectedObjectId);
    const def = object && state.objectDefs?.find(d => d.id === object.defId);
    const item = object ?? room;
    const anchor = item ? {
      x: state.panX + state.zoom * SCALE * (item.xCm + (item.widthCm ?? def?.widthCm ?? 0) / 2),
      y: state.panY + state.zoom * SCALE * (item.yCm + (item.heightCm ?? def?.heightCm ?? 0) / 2),
    } : { x: VIEWBOX_SIZE/2, y: VIEWBOX_SIZE/2 };
    update(moveViewport(state,anchor,anchor,state.zoom+delta),false);
  };

  return (
    <div className="workspace">
      <EditorToolbarFull zoom={view.zoom} zoomBy={zoomBy}/>
      <div className="drawing">
        <SvgCanvas
          appState={view}
          size={size}
          grid={options.grid}
          svgRef={svgRef}
          screenScale={screenScale}
          dragState={preview?.drag ?? null}
          snap={preview?.snap ?? null}
          measurePoints={points}
          measureDistance={distance}
          toolMode={mode}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerCancel}
        />
        {screenScale > 0 && <CanvasLabels state={view} size={size} screenScale={screenScale} />}
        <div className="history floating">
          <IconButton icon={Undo2} label={t('Undo (Ctrl+Z)','Rückgängig (Strg+Z)')} onClick={undo} disabled={!canUndo}/>
          <IconButton icon={Redo2} label={t('Redo (Ctrl+Y)','Wiederholen (Strg+Y)')} onClick={redo} disabled={!canRedo}/>
        </div>
        {mode !== 'measure' && <SelectionBar key={state.selectedObjectId ?? 'rooms'}/>}
        {mode === 'measure' && <div role="status" className="readout floating">
          {distance !== null ? `${+distance.toFixed(1)} cm` : points.length ?
            t('Choose end point','Endpunkt wählen') : t('Choose start point','Startpunkt wählen')}
        </div>}
        {mode === 'select' && !state.rooms.length && !state.placedObjects?.length &&
          <div className="empty-plan">
            <LayoutDashboard size={38} strokeWidth={1.6}/>
            <h2>{t('Start your floor plan','Dein erster Grundriss')}</h2>
            <button className="btn primary" onClick={() => open('plan','rooms')}><Plus size={18}/>{t('Add a room','Raum anlegen')}</button>
            <button className="link" onClick={() => open('plan','files')}>{t('Import a plan','Grundriss importieren')}</button>
          </div>}
        {!saved && mobile && <div role="alert" className="readout floating danger">{t('Not saved','Nicht gespeichert')}</div>}
      </div>
    </div>
  );
}
