'use client';

import { useEffect, useRef, useState } from 'react';
import type { AppState, ExtendedDragState, MeasurePoint, ToolMode } from '@/src/model/types';
import * as State from '@/src/model/state';
import { getDragTarget, previewDrag, type DragOptions, type DragPreview, type DragTarget } from '@/src/editor/Drag';
import { getSvgCoordinates, moveViewport, svgPixelsToCm, type Point } from '@/src/editor/Interaction';

interface UseSvgPointerHandlersProps {
  options: DragOptions;
  appState: AppState;
  svgRef: React.RefObject<SVGSVGElement | null>;
  toolMode: ToolMode;
  onModeChange: (mode: ToolMode) => void;
  setMeasurePoints: React.Dispatch<React.SetStateAction<MeasurePoint[]>>;
  updateState: (state: AppState, recordInHistory?: boolean) => void;
}

type Pointer = React.PointerEvent<SVGSVGElement>;
type Preview = DragPreview & { drag?: ExtendedDragState };

interface Gesture {
  pointerType: string;
  inverse: DOMMatrix;
  points: Map<number, Point>;
  base: AppState;
  origin: ReturnType<typeof getAnchor>;
  target?: DragTarget;
  measure: boolean;
  tapRoom?: string;
  moved: boolean;
}

function toRoot(inverse: DOMMatrix, event: MouseEvent | Pointer): Point {
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
}

function getAnchor(points: Map<number, Point>) {
  const [a, b] = points.values();
  if (!b) return { x: a.x, y: a.y, distance: 0 };
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

function navigate({ base, origin, points }: Gesture) {
  const current = getAnchor(points);
  const scale = origin.distance > 0 ? current.distance / origin.distance : 1;
  return moveViewport(base, origin, current, base.zoom * scale);
}

function getPreview(gesture: Gesture, options: DragOptions): Preview {
  const { target, points, base } = gesture;
  if (!target?.drag) return { state: navigate(gesture) };
  const point = getSvgCoordinates(getAnchor(points), base);
  return { ...previewDrag(target.selection, target.drag, point, options), drag: target.drag };
}

function track(gesture: Gesture, event: Pointer) {
  const point = toRoot(gesture.inverse, event);
  gesture.points.set(event.pointerId, point);
  // A small amount of finger jitter must not move or snap a room on a tap.
  const threshold = gesture.pointerType === 'touch' ? 4 : 1;
  const distance = Math.hypot(point.x - gesture.origin.x, point.y - gesture.origin.y);
  if (distance >= threshold * gesture.inverse.a) gesture.moved = true;
}

export function useSvgPointerHandlers({
  appState, svgRef, toolMode, setMeasurePoints, updateState, onModeChange, options,
}: UseSvgPointerHandlersProps) {
  const active = useRef<Gesture | null>(null);
  const frame = useRef<number | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  const hold = useRef<number | null>(null);
  function cancelHold() {
    if (hold.current !== null) window.clearTimeout(hold.current);
    hold.current = null;
  }

  function cancelFrame() {
    cancelHold();
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }

  // An external edit (e.g. keyboard undo) invalidates the snapshot being dragged.
  useEffect(() => {
    setPreview(null);
    return () => {
      active.current = null;
      cancelFrame();
    };
  }, [appState, toolMode]);

  function handleSvgPointerDown(event: Pointer) {
    if (event.button !== 0 && event.button !== 1) return;
    if (event.button === 1) event.preventDefault();
    const svg = event.currentTarget;
    const gesture = active.current;
    if (gesture) {
      if (event.pointerType !== 'touch' || gesture.pointerType !== 'touch') return;
      svg.setPointerCapture(event.pointerId);
      cancelFrame();
      // A second finger cancels any provisional edit. Keep a pan already in progress.
      if (gesture.moved && !gesture.target?.drag) gesture.base = navigate(gesture);
      gesture.points.set(event.pointerId, toRoot(gesture.inverse, event));
      gesture.origin = getAnchor(gesture.points);
      gesture.target = undefined;
      gesture.measure = false;
      gesture.moved = true;
      setPreview({ state: gesture.base });
      return;
    }

    // Only the inner group moves. The root transform stays fixed throughout a gesture.
    const inverse = svg.getScreenCTM()?.inverse();
    if (!inverse) return;
    svg.setPointerCapture(event.pointerId);
    const point = toRoot(inverse, event);
    const points = new Map([[event.pointerId, point]]);
    const measure = event.button === 0 && toolMode === 'measure';
    const target = !measure && event.button === 0
      ? getDragTarget(appState, event.target as Element, getSvgCoordinates(point, appState), event.shiftKey)
      : undefined;
    const roomId = (event.target as Element).closest('[data-room-id]')?.getAttribute('data-room-id');
    const session: Gesture = {
      pointerType: event.pointerType, inverse, points, base: appState,
      origin: getAnchor(points), target, measure, moved: false,
    };
    active.current = session;
    if (!roomId || !target || target.drag?.targetType === 'resize') return;
    if (toolMode === 'multi') {
      session.tapRoom = roomId;
      if (!appState.selectedRoomIds.includes(roomId)) session.target = undefined;
    } else if (event.pointerType === 'touch') {
      hold.current = window.setTimeout(() => {
        if (active.current !== session || session.moved) return;
        active.current = null;
        updateState(State.addToSelection(appState, roomId), false);
        onModeChange('multi');
      }, 480);
    }
  }

  function handleSvgPointerMove(event: Pointer) {
    const gesture = active.current;
    if (!gesture?.points.has(event.pointerId)) return;
    track(gesture, event);
    if (!gesture.moved || frame.current !== null) return;
    cancelHold();
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setPreview(getPreview(gesture, options));
    });
  }

  function handleSvgPointerUp(event: Pointer) {
    const gesture = active.current;
    if (!gesture?.points.has(event.pointerId)) return;
    cancelFrame();
    track(gesture, event);
    if (gesture.points.size > 1) {
      // Rebase before continuing with the remaining finger(s), never resume an edit.
      gesture.base = navigate(gesture);
      gesture.points.delete(event.pointerId);
      gesture.origin = getAnchor(gesture.points);
      setPreview({ state: gesture.base });
      return;
    }

    active.current = null;
    setPreview(null);
    if (gesture.moved) {
      // Include the final coordinates even when pointerup beats the next animation frame.
      const result = getPreview(gesture, options);
      updateState(result.state, !!result.drag);
    } else if (gesture.measure) {
      const { x, y } = getSvgCoordinates(gesture.origin, gesture.base);
      const point = svgPixelsToCm(x, y);
      setMeasurePoints(prev => prev.length === 1 ? [prev[0], point] : [point]);
    } else if (gesture.tapRoom) {
      updateState(State.toggleRoomSelection(appState, gesture.tapRoom), false);
    } else if (gesture.target && gesture.target.selection !== appState) {
      if (toolMode === 'multi') onModeChange('select');
      updateState(gesture.target.selection, false);
    }
  }

  function handleSvgPointerCancel(event: Pointer) {
    if (!active.current?.points.has(event.pointerId)) return;
    cancelFrame();
    active.current = null;
    setPreview(null);
  }

  // The canvas uses pointer events exclusively. Suppress the browser's native fling
  // so a tap on the toolbar right after a fast swipe still produces a click.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    function preventNativeGesture(event: TouchEvent) {
      if (event.cancelable) event.preventDefault();
    }
    svg.addEventListener('touchstart', preventNativeGesture, { passive: false });
    return () => svg.removeEventListener('touchstart', preventNativeGesture);
  }, [svgRef]);

  // React's delegated wheel listener is passive. Only consume wheel events on the canvas.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let view = appState;
    function handleWheel(event: WheelEvent) {
      event.preventDefault();
      if (active.current || !event.deltaY) return;
      const inverse = svg?.getScreenCTM()?.inverse();
      if (!inverse) return;
      const point = toRoot(inverse, event);
      view = moveViewport(view, point, point, view.zoom * (event.deltaY > 0 ? 0.9 : 1.1));
      updateState(view, false);
    }
    svg.addEventListener('wheel', handleWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleWheel);
  }, [appState, svgRef, updateState]);

  return {
    preview, handleSvgPointerDown, handleSvgPointerMove, handleSvgPointerUp, handleSvgPointerCancel,
  };
}
