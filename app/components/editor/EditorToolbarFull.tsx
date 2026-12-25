import { LockKeyhole, LockKeyholeOpen, Maximize, Menu, Minus, MousePointerSquareDashed, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus, Ruler, SlidersHorizontal } from 'lucide-react';
import * as State from '@/src/model/state';
import { usePlanner } from '../../Planner';
import { IconButton } from '../Controls';

export default function EditorToolbarFull({zoom, zoomBy}: {zoom: number; zoomBy: (step: number) => void}) {
  const { t, state, update, mobile, mode, tool, toggle, collapsed, fit } = usePlanner();
  const locked = State.areAllRoomsLocked(state);
  return (
    <nav className="toolbar" aria-label={t('Editor tools','Werkzeuge')}>
      <IconButton icon={mobile ? Menu : collapsed.plan ? PanelLeftOpen : PanelLeftClose}
        label={mobile ? t('Menu','Menü') : collapsed.plan ? t('Show project','Projekt anzeigen') : t('Hide project','Projekt ausblenden')}
        onClick={() => toggle('plan')}/>
      <div className="toolset">
        <IconButton icon={MousePointerSquareDashed} label={t('Select tool (Esc)','Auswählen (Esc)')}
          aria-pressed={mode === 'select'} onClick={() => tool('select')}><span>{t('Select','Auswahl')}</span></IconButton>
        <IconButton icon={Ruler} label={t('Measure tool (M)','Messen (M)')} aria-pressed={mode === 'measure'}
          onClick={() => tool(mode === 'measure' ? 'select' : 'measure')}><span>{t('Measure','Messen')}</span></IconButton>
        <IconButton icon={locked ? LockKeyhole : LockKeyholeOpen} disabled={!state.rooms.length} aria-pressed={locked}
          label={locked ? t('Unlock all rooms','Alle Räume entsperren') : t('Lock all rooms','Alle Räume sperren')}
          onClick={() => update(s => State.setAllRoomsLocked(s,!locked))}/>
      </div>
      <div className="toolset">
        <IconButton icon={Minus} label={t('Zoom out','Verkleinern')} onClick={() => zoomBy(-0.2)}/>
        <button className="percent" title={t('Reset view','Ansicht zurücksetzen')} onClick={() => update(s => State.updateViewport(s,50,50,1),false)}>
          {Math.round(zoom*100)}%
        </button>
        <IconButton icon={Plus} label={t('Zoom in','Vergrößern')} onClick={() => zoomBy(0.2)}/>
        <IconButton icon={Maximize} label={t('Fit plan','Grundriss einpassen')} onClick={fit}><span>{t('Fit','Einpassen')}</span></IconButton>
      </div>
      <IconButton icon={mobile ? SlidersHorizontal : collapsed.properties ? PanelRightOpen : PanelRightClose}
        label={mobile ? t('Properties','Eigenschaften') : collapsed.properties ? t('Show properties','Eigenschaften anzeigen') : t('Hide properties','Eigenschaften ausblenden')}
        onClick={() => toggle('properties')}/>
    </nav>
  );
}
