import { useRef } from 'react';
import { Armchair, Box, CheckCheck, Copy, Download, FolderOpen, Grid2X2, House, LockKeyhole, Moon, Plus, RotateCw, Settings2, Trash2, TriangleAlert, Upload } from 'lucide-react';
import { usePlanner } from '../../Planner';
import * as State from '@/src/model/state';
import { exportStateAsJson } from '@/src/storage/localStorage';
import { SizeForm } from '../forms/SizeForm';
import { IconButton, MeasureField, Switch } from '../Controls';
import { Group, Panel } from './Panel';

export function Settings() {
  const { state, update, t, options, setOptions } = usePlanner();
  const toggle = (key: keyof typeof options) => setOptions(p => ({...p, [key]: !p[key]}));
  return (
    <div className="stack">
      <MeasureField label={t('Default wall thickness','Standard-Wandstärke')} value={state.globalWallThicknessCm}
        min={0} onCommit={n => update(s => State.updateGlobalWallThickness(s,n))} />
      <Switch label={t('Show 10 cm grid','10-cm-Raster anzeigen')} checked={options.grid}
        onChange={() => setOptions(p => ({...p, grid: !p.grid, snap: false}))} />
      <Switch label={t('Snap to grid','Am Raster einrasten')} checked={options.snap} disabled={!options.grid}
        onChange={() => toggle('snap')} />
      <Switch label={t('Move furniture with rooms','Möbel mit Räumen bewegen')} checked={options.carry}
        onChange={() => toggle('carry')} />
      <Switch label={<><Moon size={16}/>{t('Dark mode','Dunkelmodus')}</>} checked={options.dark} onChange={() => toggle('dark')} />
      {!!state.objectDefs?.length &&
        <button className="btn danger" onClick={() => {
          if (confirm(t('Delete all placed furniture and library entries?', 'Alle platzierten Möbel und Bibliothekseinträge löschen?'))) update(State.deleteAllObjects);
        }}><Trash2 size={16}/>{t('Delete all furniture','Alle Möbel löschen')}</button>}
    </div>
  );
}

export default function LeftPanel() {
  const {state, update, t, saved, close, fit, importPlan, tool} = usePlanner();
  const input = useRef<HTMLInputElement>(null);
  const defs = new Map(state.objectDefs?.map(d => [d.id,d]));
  const rooms = new Map(state.rooms.map(r => [r.id,r]));
  const select = (id: string) => { update(s => State.selectObject(s,id), false); tool('select'); close(); };
  const selected = state.selectedRoomIds.length === 1 ? rooms.get(state.selectedRoomIds[0]) : undefined;
  return (
    <Panel side="plan" header={<div className="brand"><span><House size={20}/></span>BasedPlanning</div>}>
      <Group id="rooms" title={t('Rooms','Räume')} icon={Grid2X2} expanded count={rooms.size}>
        <SizeForm room submit={(name, w, h) => {
          update(s => State.addRoom(s,name,w,h));
          tool('select'); close(); fit();
        }}/>
        {rooms.size > 0 && <div className="items">
          {state.rooms.map(r => (
            <button key={r.id} className="list-item" aria-pressed={state.selectedRoomIds.includes(r.id)}
              onClick={e => {
                const multi = e.shiftKey;
                update(s => multi ? State.toggleRoomSelection(s, r.id) : State.selectRoom(s,r.id),false);
                tool('select'); close();
              }}>
              <span className="dot"/><strong>{r.name}</strong>{r.locked && <LockKeyhole size={14}/>}
              <small>{+r.widthCm.toFixed(1)} × {+r.heightCm.toFixed(1)} cm</small>
            </button>
          ))}
        </div>}
      </Group>
      <Group id="library" title={t('Furniture library','Möbelbibliothek')} icon={Armchair} expanded count={defs.size}>
        <SizeForm submit={(name,w,h) => update(s => State.addObjectDef(s,name,w,h))}/>
        {!!defs.size && <div className="items">
          <p className="hint">{selected ? t('Place in ','Einfügen in ') + selected.name : t('Select one room to place furniture.','Zum Platzieren einen Raum wählen.')}</p>
          {state.objectDefs?.map(d => (
            <div className="list-row" key={d.id}>
              <span className="entry"><strong>{d.name}</strong><small>{d.widthCm} × {d.heightCm} cm</small></span>
              <IconButton icon={Plus} label={t('Place ','Platzieren · ') + d.name} disabled={!selected} onClick={() => {
                if (!selected) return;
                update(s => State.placeObject(s,d.id,selected.id,selected.xCm + (selected.widthCm-d.widthCm)/2,selected.yCm + (selected.heightCm-d.heightCm)/2));
                tool('select'); close();
              }}/>
            </div>
          ))}
        </div>}
      </Group>
      <Group id="furniture" title={t('Placed furniture','Platzierte Möbel')} icon={Box} count={state.placedObjects?.length ?? 0}>
        {!state.placedObjects?.length && <p className="hint">{t('No furniture placed yet.','Noch keine Möbel platziert.')}</p>}
        {state.placedObjects?.map(p => (
          <div className="list-row" key={p.id}>
            <button className="entry" aria-pressed={state.selectedObjectId === p.id} onClick={() => select(p.id)}>
              <strong>{defs.get(p.defId)?.name}</strong><small>{rooms.get(p.roomId)?.name} · {p.rotationDeg ?? 0}°</small>
            </button>
            <IconButton icon={Copy} label={t('Duplicate','Duplizieren')} onClick={() => update(s => State.duplicatePlacedObject(s,p.id))}/>
            <IconButton icon={RotateCw} label={t('Rotate 15°','Um 15° drehen')} onClick={() => update(s => State.updatePlacedObjectRotation(s,p.id,((p.rotationDeg ?? 0)+15)%360))}/>
          </div>
        ))}
      </Group>
      <Group id="settings" title={t('Project settings','Projekteinstellungen')} icon={Settings2}>
        <Settings/>
      </Group>
      <Group id="files" title={t('Import & export','Import & Export')} icon={FolderOpen}>
        <button className="btn" onClick={() => input.current?.click()}><Upload size={17}/> {t('Import JSON','JSON importieren')}</button>
        <input ref={input} hidden type="file" accept=".json" onChange={e => {
          const file = e.target.files?.[0];
          if (file) void importPlan(file);
          e.target.value = '';
        }}/>
        <button className="btn" onClick={() => exportStateAsJson(state)}><Download size={17}/> {t('Export JSON','JSON exportieren')}</button>
      </Group>
      <div className={saved ? 'saved' : 'saved danger'} role="status">{saved
        ? <><CheckCheck size={16}/>{t('Saved locally','Lokal gespeichert')}</>
        : <><TriangleAlert size={16}/>{t('Not saved · Export a copy','Nicht gespeichert · Kopie exportieren')}</>}
      </div>
    </Panel>
  );
}
