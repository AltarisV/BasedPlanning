import { useMemo } from 'react';
import type { AppState } from '@/src/model/types';
import { SCALE, VIEWBOX_SIZE } from '../constants/editor';

interface Props {
  state: AppState;
  size: { width: number; height: number };
  screenScale: number;
}

export default function CanvasLabels({ state, size, screenScale }: Props) {
  const { rooms, globalWallThicknessCm, objectDefs } = state;

  // Room overlap tests depend only on the floor plan, never on a pan or pinch.
  const roomLabels = useMemo(() => {
    const bounds = rooms.map(room => ({
      room,
      left: room.xCm - (room.wallThickness?.west ?? globalWallThicknessCm),
      top: room.yCm - (room.wallThickness?.north ?? globalWallThicknessCm),
      right: room.xCm + room.widthCm + (room.wallThickness?.east ?? globalWallThicknessCm),
      bottom: room.yCm + room.heightCm + (room.wallThickness?.south ?? globalWallThicknessCm),
    }));
    return bounds.map(({ room, top, bottom }) => {
      const x = room.xCm + room.widthCm / 2;
      const halfWidth = Math.max(room.name.length * 4, 30);
      const overlaps = (y: number) => bounds.some(other =>
        other.room !== room && x + halfWidth > other.left && x - halfWidth < other.right &&
        y + 15 > other.top && y - 15 < other.bottom
      );
      if (!overlaps(top - 20)) return { room, x, y: top, side: -1 };
      if (!overlaps(bottom + 20)) return { room, x, y: bottom, side: 1 };
      return { room, x, y: room.yCm + room.heightCm / 2, side: 0 };
    });
  }, [rooms, globalWallThicknessCm]);

  const defs = useMemo(() => new Map(objectDefs?.map(d => [d.id, d])), [objectDefs]);
  const pxPerCm = screenScale * state.zoom * SCALE;
  const left = (size.width - VIEWBOX_SIZE * screenScale) / 2 + state.panX * screenScale;
  const top = (size.height - VIEWBOX_SIZE * screenScale) / 2 + state.panY * screenScale;
  const position = (x: number, y: number, dy = 0) => ({
    transform: `translate(${left + x * pxPerCm}px, ${top + y * pxPerCm + dy}px) translate(-50%, -50%)`,
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {roomLabels.map(({ room, x, y, side }) => (
        <div
          key={room.id}
          style={position(x, y, side * Math.max(18, 20 * pxPerCm))}
          className={`absolute top-0 left-0 whitespace-nowrap rounded-md px-2 py-1 text-[13px] leading-4 font-medium shadow-sm border ${
            state.selectedRoomIds.includes(room.id) ? 'bg-blue-50 border-blue-300 text-blue-900' : 'bg-white/90 border-gray-200 text-gray-700'
          }`}
        >
          {room.name}
        </div>
      ))}
      {state.placedObjects?.map(object => {
        const def = defs.get(object.defId);
        if (!def) return null;
        const width = object.widthCm ?? def.widthCm;
        const height = object.heightCm ?? def.heightCm;
        const minSize = Math.min(width, height) * pxPerCm;
        if (minSize < 30) return null;

        return (
          <div
            key={object.id}
            style={{
              ...position(object.xCm + width / 2, object.yCm + height / 2),
              maxWidth: width * pxPerCm * 0.9,
              fontSize: Math.min(13, Math.max(8, minSize * 0.25)),
            }}
            className="absolute top-0 left-0 truncate rounded-lg px-1.5 py-0.5 leading-tight font-medium shadow-sm border bg-white/95 border-slate-200 text-slate-700"
          >
            {def.name}
          </div>
        );
      })}
    </div>
  );
}
