import { Plus } from 'lucide-react';
import { usePlanner } from '../../Planner';

export function SizeForm({ room, submit }: { room?: boolean; submit: (name: string, w: number, h: number) => void }) {
  const {t} = usePlanner();
  return (
    <form className="stack" onSubmit={e => {
      e.preventDefault();
      const fields = new FormData(e.currentTarget);
      const name = String(fields.get('name')).trim();
      if (!name) return;
      submit(name, Number(fields.get('width')), Number(fields.get('height')));
      e.currentTarget.reset();
    }}>
      <label className="field">{room ? t('Room name','Raumname') : t('Furniture name','Möbelname')}
        <input name="name" required pattern=".*\S.*" type="text"
          placeholder={room ? t('e.g. Living room','z. B. Wohnzimmer') : t('e.g. Sofa','z. B. Sofa')} />
      </label>
      <div className="pair">
        <label className="field">{t('Width (cm)','Breite (cm)')}
          <input required name="width" type="number" min="1" step="any" defaultValue={room ? 300 : 50}/>
        </label>
        <label className="field">{t('Depth (cm)','Tiefe (cm)')}
          <input required name="height" type="number" min="1" step="any" defaultValue={room ? 400 : 50}/>
        </label>
      </div>
      <button className="btn primary"><Plus size={18}/>{room ? t('Add room','Raum hinzufügen') : t('Add to library','Zur Bibliothek hinzufügen')}</button>
    </form>
  );
}
