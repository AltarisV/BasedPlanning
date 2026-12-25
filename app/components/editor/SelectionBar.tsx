import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Copy, DoorOpen, LockKeyhole, LockKeyholeOpen, Move, RotateCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { usePlanner } from '../../Planner';
import { IconButton } from '../Controls';
import * as State from '@/src/model/state';
import { duplicateRoom } from '@/src/model/placement';

export default function SelectionBar() {
  const { t, state, update, room, item, open, remove, fit, mode, tool } = usePlanner();
  const [moving, setMoving] = useState(false);
  const [step, setStep] = useState(1);
  const ids = state.selectedRoomIds;
  const multi = mode === 'multi';
  if (!ids.length && !item && !multi) return null;
  const locked = !item && ids.length > 0 && state.rooms.filter(r => ids.includes(r.id)).every(r => r.locked);
  return (
    <div className="selection floating" role="group" aria-label={t('Selection actions','Aktionen zur Auswahl')}>
      {multi && <div className="multi-hint">
        {ids.length} {t('selected · Tap rooms to toggle','gewählt · Räume antippen')}
        <IconButton icon={Check} label={t('Done','Fertig')} onClick={() => tool('select')}>{t('Done','Fertig')}</IconButton>
      </div>}
      {moving && item ? <div className="action-row nudge">
        <select aria-label={t('Move by','Schrittweite')} value={step} onChange={e => setStep(Number(e.target.value))}>
          {[1,5,10].map(n => <option value={n} key={n}>{n} cm</option>)}
        </select>
        {([[ArrowLeft,-1,0,t('Left','Links')],[ArrowUp,0,-1,t('Up','Oben')],[ArrowDown,0,1,t('Down','Unten')],[ArrowRight,1,0,t('Right','Rechts')]] as const).map(([icon,x,y,label]) =>
          <IconButton key={label} icon={icon} label={label} onClick={() => update(s => State.nudgeSelectedObject(s,x*step,y*step))}/>)}
        <IconButton icon={Check} label={t('Done','Fertig')} onClick={() => setMoving(false)}/>
      </div> : !!(ids.length || item) && <div className="action-row">
        <IconButton icon={SlidersHorizontal} label={t('Edit properties','Eigenschaften bearbeiten')} onClick={() => open('properties','details')}>Details</IconButton>
        {item ?
          <IconButton icon={RotateCw} label={t('Rotate 90°','Um 90° drehen')}
            onClick={() => update(s => State.updatePlacedObjectRotation(s,item.id,((item.rotationDeg ?? 0)+90)%360))}>90°</IconButton>
          : <IconButton icon={locked ? LockKeyholeOpen : LockKeyhole} label={locked ? t('Unlock selection','Auswahl entsperren') : t('Lock selection','Auswahl sperren')}
              onClick={() => update(s => ({ ...s, rooms:s.rooms.map(r => ids.includes(r.id) ? {...r,locked:!locked} : r) }))}>
              {locked ? t('Unlock','Freigeben') : t('Lock','Sperren')}
            </IconButton>}
        {(room || item) && <IconButton icon={Copy} label={t('Duplicate selection','Auswahl duplizieren')} onClick={() => {
          if (room) {
            update(s => duplicateRoom(s,room,room.name + t(' (copy)',' (Kopie)')));
            fit(); tool('select');
          } else if (item) update(s => State.duplicatePlacedObject(s,item.id));
        }}>{t('Copy','Kopie')}</IconButton>}
        {room && <IconButton icon={DoorOpen} label={t('Doors & windows','Türen & Fenster')} onClick={() => open('properties','openings')}>
          {t('Opening','Öffnung')}
        </IconButton>}
        {item && <IconButton icon={Move} label={t('Move item','Möbel verschieben')} onClick={() => setMoving(true)}>{t('Move','Bewegen')}</IconButton>}
        {ids.length>1 && <IconButton icon={X} label={t('Clear selection','Auswahl aufheben')} onClick={() => {
          update(State.clearSelection,false); tool('select');
        }}>{t('Clear','Aufheben')}</IconButton>}
        <IconButton icon={Trash2} label={t('Delete selection','Auswahl löschen')} className="danger" onClick={remove}>
          {t('Delete','Löschen')}
        </IconButton>
      </div>}
    </div>
  );
}
