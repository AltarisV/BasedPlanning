import { useState } from 'react';
import { LockKeyhole, LockKeyholeOpen, Square } from 'lucide-react';
import type { Room, WallSide } from '@/src/model/types';
import * as State from '@/src/model/state';
import { usePlanner } from '../../Planner';
import { IconButton, MeasureField, Switch } from '../Controls';

export const sides: WallSide[] = ['north','south','west','east'];
export function useSideNames() {
  const { t } = usePlanner();
  return { north: t('North','Nord'), south: t('South','Süd'), west: t('West','West'), east: t('East','Ost') };
}

export function RoomPropertiesPanel({room}: {room: Room}) {
  const { state, update, t } = usePlanner();
  const names = useSideNames();
  const [draft, setDraft] = useState<string | null>(null);
  const individual = !!room.wallLengths;
  return (
    <>
      <div className="entity">
        <Square size={20}/>
        <div className="entry">
          <input aria-label={t('Room name','Raumname')} value={draft ?? room.name} onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            onBlur={() => {
              const name = draft?.trim();
              if (name && name !== room.name) update(s => State.updateRoomName(s,room.id,name));
              setDraft(null);
            }}/>
          <small>{+room.widthCm.toFixed(2)} × {+room.heightCm.toFixed(2)} cm</small>
        </div>
        <IconButton icon={room.locked ? LockKeyhole : LockKeyholeOpen} aria-pressed={!!room.locked}
          label={room.locked ? t('Unlock room','Raum entsperren') : t('Lock room','Raum sperren')}
          onClick={() => update(s => State.toggleRoomLock(s,room.id))}/>
      </div>
      <section className="stack">
        <h3>{t('Dimensions','Maße')}</h3>
        <div className="pair">
          <MeasureField label={t('Width','Breite')} value={room.widthCm} min={1} disabled={room.locked}
            onCommit={n => update(s => State.updateRoomDimensions(s,room.id,n,room.heightCm))}/>
          <MeasureField label={t('Depth','Tiefe')} value={room.heightCm} min={1} disabled={room.locked}
            onCommit={n => update(s => State.updateRoomDimensions(s,room.id,room.widthCm,n))}/>
        </div>
        <Switch label={t('Custom wall lengths','Individuelle Wandlängen')} checked={individual} disabled={room.locked}
          onChange={() => update(s => State.updateRoomWallLengths(s, room.id, individual ? undefined : {}))}/>
        {individual && <div className="pair">{sides.map(side =>
          <MeasureField key={side} label={names[side]} value={State.getWallLength(room,side)} min={1} disabled={room.locked}
            onCommit={n => update(s => State.updateRoomWallLengths(s, room.id, {...room.wallLengths, [side]: n}))}/>
        )}</div>}
      </section>
      <section className="stack">
        <h3>{t('Wall thickness','Wandstärke')}</h3>
        <div className="pair">{sides.map(side =>
          <MeasureField key={side} label={names[side]} value={room.wallThickness?.[side]} optional min={0}
            placeholder={String(state.globalWallThicknessCm)}
            onCommit={n => update(s => State.updateRoomWallThickness(s,room.id, {
              ...room.wallThickness, [side]: Number.isFinite(n) ? n : undefined,
            }))}/>
        )}</div>
        <p className="hint">{t('Leave empty for the default','Leer lassen für den Standardwert')} · {state.globalWallThicknessCm} cm</p>
      </section>
    </>
  );
}
