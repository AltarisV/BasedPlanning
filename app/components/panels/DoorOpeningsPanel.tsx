import { useState } from 'react';
import { DoorOpen, PanelTop, Pencil, Plus, Save, SquareDashed, Trash2 } from 'lucide-react';
import type { Room, WallOpening, WallSide, OpeningType } from '@/src/model/types';
import * as State from '@/src/model/state';
import { usePlanner } from '../../Planner';
import { IconButton } from '../Controls';
import { sides, useSideNames } from './RoomPropertiesPanel';

const icons = { door: DoorOpen, passage: SquareDashed, window: PanelTop };
export function DoorOpeningsPanel({ room }: { room: Room }) {
  const { state, update, t } = usePlanner();
  const walls = useSideNames();
  const names = { door: t('Door','Tür'), passage: t('Passage','Durchgang'), window: t('Window','Fenster') };
  const openings = State.getOpeningsForRoom(state, room.id);
  const [editing, setEditing] = useState<string>();
  const current = openings.find(o => o.id === editing);
  const [type, setType] = useState<OpeningType>('door');
  const [wall, setWall] = useState<WallSide>('north');
  const [error,setError] = useState('');
  function edit(o?: WallOpening) {
    setEditing(o?.id);
    setType(o?.type ?? 'door');
    setWall(o?.wall ?? 'north');
    setError('');
  }
  return (
    <section className="stack" data-section="openings">
      <h3>{t('Doors & windows','Türen & Fenster')}</h3>
      <form className="stack" key={current?.id ?? 'new'} onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const pos = Number(data.get('position')), width = Number(data.get('width'));
        if (pos + width > State.getWallLength(room,wall)) {
          setError(t('The opening extends past the wall.','Die Öffnung ragt über die Wand hinaus.'));
          return;
        }
        const swingSide = data.get('side') as WallOpening['swingSide'];
        const swingDirection = data.get('direction') as WallOpening['swingDirection'];
        update(s => {
          const next = current ? s : State.addWallOpening(s,room.id,wall,type,pos,width);
          const id = current?.id ?? next.wallOpenings![next.wallOpenings!.length-1].id;
          return State.updateWallOpening(next,id,pos,width,type,swingSide || undefined,swingDirection || undefined);
        });
        setError('');
        if (current) edit();
        else e.currentTarget.reset();
      }}>
        <div className="segments">
          {(Object.keys(icons) as OpeningType[]).map(k => {
            const Icon = icons[k];
            return <button key={k} type="button" aria-pressed={type===k} onClick={() => setType(k)}><Icon size={16}/>{names[k]}</button>;
          })}
        </div>
        <label className="field">{t('Wall','Wand')}
          <select value={wall} disabled={!!current} onChange={e => setWall(e.target.value as WallSide)}>
            {sides.map(k => <option value={k} key={k}>{walls[k]} · {+State.getWallLength(room,k).toFixed(2)} cm</option>)}
          </select>
        </label>
        <div className="pair">
          <label className="field">{t('Offset (cm)','Abstand (cm)')}<input name="position" type="number" step="any" min={0} required defaultValue={current?.positionCm ?? 50}/></label>
          <label className="field">{t('Width (cm)','Breite (cm)')}<input name="width" type="number" step="any" min={10} required defaultValue={current?.widthCm ?? 90}/></label>
          {type === 'door' && <>
            <label className="field">{t('Hinge','Anschlag')}
              <select name="side" defaultValue={current?.swingSide ?? 'left'}>
                <option value="left">{wall==='north'||wall==='south' ? t('Left','Links') : t('Top','Oben')}</option>
                <option value="right">{wall==='north'||wall==='south' ? t('Right','Rechts') : t('Bottom','Unten')}</option>
              </select>
            </label>
            <label className="field">{t('Swing','Öffnung')}
              <select name="direction" defaultValue={current?.swingDirection ?? 'inward'}>
                <option value="inward">{t('Inward','Innen')}</option><option value="outward">{t('Outward','Außen')}</option>
              </select>
            </label>
          </>}
        </div>
        {error && <p className="hint danger" role="alert">{error}</p>}
        {current ? <div className="pair">
          <button type="button" className="btn" onClick={() => edit()}>{t('Cancel','Abbrechen')}</button>
          <button className="btn primary"><Save size={16}/>{t('Save','Speichern')}</button>
        </div> : <button className="btn primary"><Plus size={16}/>{t('Add '+names[type].toLowerCase(), names[type]+' hinzufügen')}</button>}
      </form>
      {openings.map(o => (
        <div className="list-row" key={o.id}>
          <div className="entry"><strong>{names[o.type]} · {walls[o.wall]}</strong><small>{o.widthCm} cm · {t('Offset','Abstand')} {o.positionCm} cm</small></div>
          <IconButton icon={Pencil} label={t('Edit opening','Öffnung bearbeiten')} onClick={e => {
            edit(o); e.currentTarget.closest('section')?.scrollIntoView();
          }}/>
          <IconButton icon={Trash2} label={t('Delete opening','Öffnung löschen')} onClick={() => {
            if (confirm(t('Delete this opening?', 'Öffnung löschen?'))) {
              if (current?.id === o.id) edit();
              update(s => State.deleteWallOpening(s,o.id));
            }
          }}/>
        </div>
      ))}
    </section>
  );
}
