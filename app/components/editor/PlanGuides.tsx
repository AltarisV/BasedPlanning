import type { AppState, Room } from '@/src/model/types';
import { GRID_CM } from '@/src/editor/Snap';
import { getRoomCorners } from '@/src/utils/geometry';
import { SCALE, VIEWBOX_SIZE } from '../constants/editor';

// Draw only the viewport, with patterns pinned to the origin of the floor plan.
export function Grid({ state, size, pixel }: {
  state: AppState; size: {width: number; height: number}; pixel: number;
}) {
  const width = size.width * pixel, height = size.height * pixel;
  const x = (VIEWBOX_SIZE / 2 - state.panX) / state.zoom - width / 2;
  const y = (VIEWBOX_SIZE / 2 - state.panY) / state.zoom - height / 2;
  const step = GRID_CM * SCALE;
  return <g pointerEvents="none" data-grid={GRID_CM}>
    {[step, step * 5].map(spacing => {
      if (spacing < 3 * pixel) return null;
      const id = 'grid-' + spacing;
      return <g key={id}>
        <defs>
          <pattern id={id} width={spacing} height={spacing} patternUnits="userSpaceOnUse">
            <path d={`M ${spacing} 0 H 0 V ${spacing}`} fill="none" strokeWidth={pixel * 1.6}
              stroke={spacing === step ? 'var(--grid)' : 'var(--grid-strong)'}/>
          </pattern>
        </defs>
        <rect x={x} y={y} width={width} height={height} fill={`url(#${id})`} opacity={0.55}/>
      </g>;
    })}
  </g>;
}

export function WallDimensions({ room, thickness, pixel }: {
  room: Room; thickness: number; pixel: number;
}) {
  const { nw, ne, se, sw } = getRoomCorners(room);
  const corners = [nw, ne, se, sw];
  // Clockwise edges share the same outward normal in their local coordinates.
  return <g pointerEvents="none" fill="var(--accent)">
    {(['north','east','south','west'] as const).map((side,i) => {
      const start = corners[i], end = corners[(i+1)%4];
      const dx = end.x - start.x, dy = end.y - start.y;
      const cm = Math.hypot(dx,dy);
      const length = cm * SCALE / pixel;
      const label = +cm.toFixed(1) + ' cm';
      const box = label.length * 6.7 + 10;
      if (length < box + 4) return null;
      const angle = Math.atan2(dy,dx) * 180 / Math.PI;
      const offset = (room.wallThickness?.[side] ?? thickness) * SCALE / pixel + 17;
      return <g key={side} data-dimension={side}
        transform={`translate(${start.x*SCALE} ${start.y*SCALE}) rotate(${angle}) scale(${pixel}) translate(0 ${-offset})`}>
        <path d={`M0 -4 V4 M0 0 H${length} M${length} -4 V4`} stroke="var(--accent)" fill="none"/>
        <g transform={`translate(${length/2} 0) rotate(${Math.abs(angle) > 90 ? 180 : 0})`}>
          <rect x={-box/2} y="-9" width={box} height="18" rx="5" fill="var(--surface)"/>
          <text textAnchor="middle" y="4" fontSize="12" fontWeight="550">{label}</text>
        </g>
      </g>;
    })}
  </g>;
}
