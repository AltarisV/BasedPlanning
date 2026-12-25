import type { AppState, Room } from '../model/types';
import { getRoomBoundingBox, getRotatedBoundingBox, isRoomRectangular } from '../utils/geometry';
import { SCALE } from '../utils/scale';

export function outerRoom(room: Room, thickness: number) {
  const box = getRoomBoundingBox(room);
  const t = room.wallThickness;
  // Angled wall normals can project onto both axes.
  const margin = isRoomRectangular(room) ? 0 : Math.max(thickness, ...Object.values(t ?? {}).map(v => v ?? 0));
  return {
    left: box.x - Math.max(margin, t?.west ?? thickness),
    top: box.y - Math.max(margin, t?.north ?? thickness),
    right: box.x + box.width + Math.max(margin, t?.east ?? thickness),
    bottom: box.y + box.height + Math.max(margin, t?.south ?? thickness),
  };
}

export function fitViewport(state: AppState, size: { width: number; height: number }, viewBox: number): AppState {
  const { width, height } = size;
  if (!width || !height) return state;
  const boxes = state.rooms.map(room => outerRoom(room, state.globalWallThicknessCm));
  const indices = new Map(state.rooms.map((r, i) => [r.id, i]));
  for (const door of state.wallOpenings ?? []) {
    if (door.type !== 'door' || door.swingDirection !== 'outward') continue;
    const i = indices.get(door.roomId);
    if (i === undefined || !isRoomRectangular(state.rooms[i])) continue;
    const box = { ...boxes[i] };
    if (door.wall === 'north') box.top -= door.widthCm;
    if (door.wall === 'south') box.bottom += door.widthCm;
    if (door.wall === 'west') box.left -= door.widthCm;
    if (door.wall === 'east') box.right += door.widthCm;
    boxes.push(box);
  }
  const defs = new Map(state.objectDefs?.map(d => [d.id, d]));
  for (const item of state.placedObjects ?? []) {
    const def = defs.get(item.defId);
    if (!def) continue;
    const w = item.widthCm ?? def.widthCm, h = item.heightCm ?? def.heightCm;
    const box = getRotatedBoundingBox(w, h, item.rotationDeg ?? 0);
    const left = item.xCm + (w - box.width) / 2, top = item.yCm + (h - box.height) / 2;
    boxes.push({ left, top, right: left + box.width, bottom: top + box.height });
  }
  if (!boxes.length) return { ...state, panX: 50, panY: 50, zoom: 1 };
  const bounds = boxes.reduce((a,b) => ({
    left: Math.min(a.left,b.left), right: Math.max(a.right,b.right),
    top: Math.min(a.top,b.top), bottom: Math.max(a.bottom,b.bottom),
  }));
  // SVG uses xMidYMid meet. Leave space for dimensions and floating actions.
  const scale = Math.min(width, height) / viewBox;
  const padX = Math.min(46, width * 0.13);
  const padY = Math.min(105, height * 0.27);
  const zoom = Math.min(8,
    (width - 2 * padX) / ((bounds.right - bounds.left) * SCALE * scale),
    (height - 2 * padY) / ((bounds.bottom - bounds.top) * SCALE * scale));
  return {
    ...state, zoom,
    panX: (viewBox - (bounds.left + bounds.right) * SCALE * zoom) / 2,
    panY: (viewBox - (bounds.top + bounds.bottom) * SCALE * zoom) / 2,
  };
}
