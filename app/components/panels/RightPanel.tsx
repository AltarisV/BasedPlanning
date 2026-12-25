import { Armchair, MousePointerSquareDashed, RotateCw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { usePlanner } from '../../Planner';
import * as State from '@/src/model/state';
import { Panel } from './Panel';
import { MeasureField } from '../Controls';
import { DoorOpeningsPanel } from './DoorOpeningsPanel';
import { RoomPropertiesPanel } from './RoomPropertiesPanel';
import { Settings } from './LeftPanel';

function Furniture() {
  const { state, item, def, update, t } = usePlanner();
  if (!item || !def) return null;
  const width = item.widthCm ?? def.widthCm, height = item.heightCm ?? def.heightCm;
  const rotate = (n: number) => update(s => State.updatePlacedObjectRotation(s,item.id,((n % 360)+360)%360));
  return <>
    <div className="entity"><Armchair size={21}/><div className="entry"><strong>{def.name}</strong><small>{width} × {height} cm</small></div></div>
    <section className="stack">
      <h3>{t('Size & position','Größe & Position')}</h3>
      <div className="pair">
        <MeasureField label={t('Width','Breite')} value={width} min={1} onCommit={n => update(s => State.updatePlacedObjectSize(s,item.id,n,height))}/>
        <MeasureField label={t('Depth','Tiefe')} value={height} min={1} onCommit={n => update(s => State.updatePlacedObjectSize(s,item.id,width,n))}/>
        <MeasureField label="X" value={item.xCm} onCommit={n => update(s => State.updatePlacedObjectPositionWithRoomDetection(s,item.id,n,item.yCm))}/>
        <MeasureField label="Y" value={item.yCm} onCommit={n => update(s => State.updatePlacedObjectPositionWithRoomDetection(s,item.id,item.xCm,n))}/>
      </div>
      <MeasureField label={t('Rotation','Drehung')} value={item.rotationDeg ?? 0} onCommit={rotate} unit="°"/>
      <div className="pair">
        {[15,90].map(n => <button key={n} className="btn" onClick={() => rotate((item.rotationDeg ?? 0)+n)}><RotateCw size={17}/>{n}°</button>)}
      </div>
      <label className="field">{t('Room','Raum')}
        <select value={item.roomId} onChange={e => {
          const next = state.rooms.find(r => r.id === e.target.value);
          if (next) update(s => State.updatePlacedObjectRoom(
            State.updatePlacedObjectPosition(s, item.id, next.xCm+(next.widthCm-width)/2, next.yCm+(next.heightCm-height)/2),
            item.id,next.id));
        }}>
          {state.rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
    </section>
  </>;
}

export default function RightPanel() {
  const { state, t, room, item, remove } = usePlanner();
  const count = state.selectedRoomIds.length;
  return (
    <Panel side="properties" header={<h2><SlidersHorizontal size={19}/>{t('Properties','Eigenschaften')}</h2>}>
      <div data-section="details">
        {item ? <Furniture key={item.id}/> : room ? <>
          <RoomPropertiesPanel room={room} key={room.id}/>
          <DoorOpeningsPanel room={room} key={room.id+'-openings'}/>
        </> : count > 1 ? <section className="stack">
          <h3>{count} {t('rooms selected','Räume ausgewählt')}</h3>
          {state.rooms.filter(r => state.selectedRoomIds.includes(r.id)).map(r => <div key={r.id} className="list-row">{r.name}</div>)}
        </section> : <>
          <div className="empty-props">
            <MousePointerSquareDashed size={27}/>
            <h3>{t('No selection','Keine Auswahl')}</h3>
            <p className="hint">{t('Select a room or furniture to edit it here.', 'Wähle einen Raum oder ein Möbelstück zum Bearbeiten aus.')}</p>
          </div>
          <section className="stack"><h3>{t('Project settings','Projekteinstellungen')}</h3><Settings/></section>
        </>}
        {(item || count > 0) && <section>
          <button className="btn danger" onClick={remove}><Trash2 size={16}/>
            {item ? t('Delete item','Möbel löschen') : count > 1 ? t('Delete selected rooms','Ausgewählte Räume löschen') : t('Delete room','Raum löschen')}
          </button>
        </section>}
      </div>
    </Panel>
  );
}
