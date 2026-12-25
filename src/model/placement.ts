import type { AppState, Room } from './types';
import { outerRoom } from '../editor/Fit';

/** Try neighboring slots, accounting for custom walls. Prefer compact layouts. */
export function freePosition(state: AppState, room: Room) {
  if (!state.rooms.length) return { xCm: 50, yCm: 50 };
  const existing = state.rooms.map(r => outerRoom(r, state.globalWallThicknessCm));
  const box = outerRoom(room, state.globalWallThicknessCm);
  const w = box.right - box.left, h = box.bottom - box.top;
  const gap = 20;
  const all = existing.reduce((a,b) => ({
    left: Math.min(a.left,b.left), right: Math.max(a.right,b.right),
    top: Math.min(a.top,b.top), bottom: Math.max(a.bottom,b.bottom),
  }));
  let x = all.right + gap, y = Math.max(0,all.top), best = Infinity;
  for (const b of existing) {
    for (const [left, top] of [[b.right+gap,b.top],[b.left,b.bottom+gap],[b.left-gap-w,b.top],[b.left,b.top-gap-h]]) {
      if (left < 0 || top < 0 || existing.some(other =>
        left < other.right && left+w > other.left && top < other.bottom && top+h > other.top)) continue;
      const width = Math.max(all.right,left+w) - Math.min(all.left,left);
      const height = Math.max(all.bottom,top+h) - Math.min(all.top,top);
      const score = Math.max(width,height) + 0.25 * (width + height);
      if (score < best) { best = score; x = left; y = top; }
    }
  }
  return { xCm: x + room.xCm - box.left, yCm: y + room.yCm - box.top };
}

export function duplicateRoom(state: AppState, room: Room, name: string): AppState {
  const id = 'room-' + Date.now();
  const copy = { ...room, ...freePosition(state, room), id, name, locked: false };
  const furniture = (state.placedObjects ?? []).filter(p => p.roomId === room.id).map((p,i) => ({
    ...p, id: `placed-${id}-${i}`, roomId: id,
    xCm: copy.xCm + (p.xCm-room.xCm), yCm: copy.yCm + (p.yCm-room.yCm),
  }));
  const openings = (state.wallOpenings ?? []).filter(o => o.roomId === room.id).map((o,i) => ({
    ...o, id: `opening-${id}-${i}`, roomId: id,
  }));
  return {
    ...state, rooms: [...state.rooms,copy], selectedRoomIds: [id], selectedObjectId: undefined,
    placedObjects: [...(state.placedObjects ?? []), ...furniture],
    wallOpenings: [...(state.wallOpenings ?? []), ...openings],
  };
}
