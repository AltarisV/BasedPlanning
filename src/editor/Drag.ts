import type { AppState, ExtendedDragState, PlacedObject, ResizeHandle } from '../model/types';
import * as State from '../model/state';
import { getRotatedBoundingBox } from '../utils/geometry';
import { calculateDragPosition, constrainRoomPosition, startDrag, startPlacedDrag, type Point } from './Interaction';
import * as Snap from './Snap';

export interface DragTarget {
  selection: AppState;
  drag?: ExtendedDragState;
}

/** Resolve the hit at pointer-down, before the SVG takes pointer capture. */
export function getDragTarget(state: AppState, target: Element, start: Point, shift: boolean): DragTarget {
  const placedId = target.closest('[data-placed-id]')?.getAttribute('data-placed-id');
  const placed = placedId && state.placedObjects?.find(p => p.id === placedId);
  if (placed) {
    return {
      selection: State.selectObject(state, placed.id),
      drag: { ...startPlacedDrag(placed, start.x, start.y), targetType: 'placed' },
    };
  }

  const roomId = target.closest('[data-room-id]')?.getAttribute('data-room-id');
  const room = roomId && State.getRoomById(state, roomId);
  if (!room) return { selection: State.clearSelection(state) };

  const resizeHandle = target.closest('[data-resize-handle]')?.getAttribute('data-resize-handle') as ResizeHandle | null;
  const drag = startDrag(room, start.x, start.y);
  if (resizeHandle && !room.locked) {
    return { selection: state, drag: { ...drag, targetType: 'resize', resizeHandle, initialRoom: room } };
  }
  if (shift) return { selection: State.toggleRoomSelection(state, room.id) };

  const selection = state.selectedRoomIds.includes(room.id) ? state : State.selectRoom(state, room.id);
  if (room.locked) return { selection };

  const multiDragRooms = selection.rooms
    .filter(r => selection.selectedRoomIds.includes(r.id) && !r.locked)
    .map(r => ({ id: r.id, startXCm: r.xCm, startYCm: r.yCm }));
  return { selection, drag: { ...drag, targetType: 'room', multiDragRooms } };
}

export interface DragPreview {
  state: AppState;
  snap?: Snap.SnapResult;
}

function visualBounds(state: AppState, object: PlacedObject) {
  const def = state.objectDefs?.find(d => d.id === object.defId);
  if (!def) return;
  const width = object.widthCm ?? def.widthCm;
  const height = object.heightCm ?? def.heightCm;
  const box = getRotatedBoundingBox(width, height, object.rotationDeg ?? 0);
  return {
    id: object.id,
    xCm: object.xCm + (width - box.width) / 2,
    yCm: object.yCm + (height - box.height) / 2,
    widthCm: box.width,
    heightCm: box.height,
  };
}

/** Compute each preview from the start snapshot so snapping never accumulates drift. */
export function previewDrag(state: AppState, drag: ExtendedDragState, point: Point): DragPreview {
  const { xCm, yCm } = calculateDragPosition(drag, point.x, point.y);

  if (drag.targetType === 'resize' && drag.initialRoom && drag.resizeHandle) {
    const room = drag.initialRoom;
    const handle = drag.resizeHandle;
    const dx = xCm - room.xCm;
    const dy = yCm - room.yCm;
    const left = handle.includes('w') ? Math.min(dx, room.widthCm - 10) : 0;
    const top = handle.includes('n') ? Math.min(dy, room.heightCm - 10) : 0;
    const width = room.widthCm - left + (handle.includes('e') ? dx : 0);
    const height = room.heightCm - top + (handle.includes('s') ? dy : 0);
    return { state: State.resizeRoom(state, room.id, room.xCm + left, room.yCm + top, width, height) };
  }

  if (drag.targetType === 'placed') {
    const placed = state.placedObjects?.find(p => p.id === drag.roomId);
    if (!placed) return { state };
    const bounds = visualBounds(state, { ...placed, xCm, yCm });
    if (!bounds) return { state };

    const roomId = State.findRoomAtPosition(state, bounds.xCm, bounds.yCm, bounds.widthCm, bounds.heightCm);
    const room = State.getRoomById(state, roomId ?? placed.roomId);
    if (!room) return { state: State.updatePlacedObjectPositionWithRoomDetection(state, placed.id, xCm, yCm) };

    const others = (state.placedObjects ?? [])
      .filter(p => p.roomId === room.id && p.id !== placed.id)
      .map(p => visualBounds(state, p))
      .filter(p => p !== undefined);
    const snap = Snap.calculatePlacedObjectSnap(
      bounds.widthCm, bounds.heightCm, room, bounds.xCm, bounds.yCm,
      Snap.OBJECT_SNAP_TOLERANCE_CM, others, placed.id
    );
    // Apply the visual snap offset to the unrotated storage position.
    return {
      state: State.updatePlacedObjectPositionWithRoomDetection(
        state, placed.id, xCm + (snap.xCm - bounds.xCm), yCm + (snap.yCm - bounds.yCm)
      ),
      snap,
    };
  }

  const room = State.getRoomById(state, drag.roomId);
  if (!room || !drag.multiDragRooms) return { state };
  const snap = Snap.calculateSnap(room, state.rooms, xCm, yCm, state.globalWallThicknessCm);
  const constrained = constrainRoomPosition(snap.xCm, snap.yCm);
  const moves = drag.multiDragRooms.map(r => ({
    id: r.id,
    xCm: Math.max(0, r.startXCm + constrained.xCm - drag.roomStartX),
    yCm: Math.max(0, r.startYCm + constrained.yCm - drag.roomStartY),
  }));
  return { state: State.moveRooms(state, moves), snap };
}
