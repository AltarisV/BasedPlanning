/**
 * Interaction helpers for SVG pointer events (drag, pan, zoom).
 *
 * IMPORTANT: In your page.tsx, rooms are rendered inside:
 *   <g transform={`translate(panX panY) scale(zoom)`}>
 *
 * That means:
 * - The room geometry (xCm * SCALE) is in "content space"
 * - Pointer coordinates from getScreenCTM() are in the SVG root user space
 * - So we must convert root-space -> content-space by inverting the pan/zoom:
 *     contentX = (rootX - panX) / zoom
 *     contentY = (rootY - panY) / zoom
 */

import type { AppState, DragState, Room, PlacedObject } from '../model/types';
import { pixelsToCm } from '../utils/scale';

export interface Point {
  x: number;
  y: number;
}

export function getSvgCoordinates(root: Point, view: AppState): Point {
  return {
    x: (root.x - view.panX) / view.zoom,
    y: (root.y - view.panY) / view.zoom,
  };
}

/** Both anchors are in root SVG units, including the viewBox's letterboxing. */
export function moveViewport(view: AppState, from: Point, to: Point, zoom = view.zoom): AppState {
  const anchor = getSvgCoordinates(from, view);
  const nextZoom = Math.max(Math.min(0.1, view.zoom), Math.min(8, zoom));
  return {
    ...view,
    panX: to.x - anchor.x * nextZoom,
    panY: to.y - anchor.y * nextZoom,
    zoom: nextZoom,
  };
}

/**
 * Convert SVG pixel coordinates to centimeters.
 */
export function svgPixelsToCm(x: number, y: number): { xCm: number; yCm: number } {
  return {
    xCm: pixelsToCm(x),
    yCm: pixelsToCm(y),
  };
}

/**
 * Find which room was clicked, if any (model-space hit test).
 * Note: This expects xCm/yCm to already be in cm.
 */
export function findRoomAtPoint(rooms: Room[], xCm: number, yCm: number): Room | undefined {
  for (let i = rooms.length - 1; i >= 0; i--) {
    const room = rooms[i];
    if (
      xCm >= room.xCm &&
      xCm <= room.xCm + room.widthCm &&
      yCm >= room.yCm &&
      yCm <= room.yCm + room.heightCm
    ) {
      return room;
    }
  }
  return undefined;
}

/**
 * Initialize a drag state for a room.
 * svgX/svgY must be in content-space pixels.
 */
export function startDrag(room: Room, svgX: number, svgY: number): DragState {
  return {
    roomId: room.id,
    startX: svgX,
    startY: svgY,
    roomStartX: room.xCm,
    roomStartY: room.yCm,
  };
}

/**
 * Initialize a drag state for a placed object.
 * svgX/svgY must be in content-space pixels.
 */
export function startPlacedDrag(placed: PlacedObject, svgX: number, svgY: number): DragState {
  return {
    roomId: placed.id,
    startX: svgX,
    startY: svgY,
    roomStartX: placed.xCm,
    roomStartY: placed.yCm,
  };
}

/**
 * Calculate the new room position (cm) based on drag movement in content-space pixels.
 */
export function calculateDragPosition(
  dragState: DragState,
  currentSvgX: number,
  currentSvgY: number
): { xCm: number; yCm: number } {
  const deltaXpx = currentSvgX - dragState.startX;
  const deltaYpx = currentSvgY - dragState.startY;

  const deltaCmX = pixelsToCm(deltaXpx);
  const deltaCmY = pixelsToCm(deltaYpx);

  return {
    xCm: dragState.roomStartX + deltaCmX,
    yCm: dragState.roomStartY + deltaCmY,
  };
}

/**
 * Constrain room position to prevent negative coordinates.
 */
export function constrainRoomPosition(
  xCm: number,
  yCm: number,
  minCm: number = 0
): { xCm: number; yCm: number } {
  return {
    xCm: Math.max(minCm, xCm),
    yCm: Math.max(minCm, yCm),
  };
}
