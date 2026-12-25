import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, X, type LucideIcon } from 'lucide-react';
import { usePlanner, type Panel as Side, type Section } from '../../Planner';
import { IconButton } from '../Controls';

export function Panel({ side, header, children }: { side: Side; header: ReactNode; children: ReactNode }) {
  const { mobile, panel, close, collapsed, t, target } = usePlanner();
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{y: number; height: number; id: number} | null>(null);
  const sheet = mobile && side === 'properties';
  const show = mobile ? panel === side : !collapsed[side];
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node || !show) return;
    setExpanded(false);
    node.showModal();
    return () => node.close();
  }, [show, mobile]);

  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!show || !target || !scroller.current) return;
    const region = scroller.current.querySelector<HTMLElement>(`[data-section="${target.section}"]`);
    if (!region) return;
    if (region instanceof HTMLDetailsElement) region.open = true;
    region.scrollIntoView({ block: 'start' });
    if (target.section === 'rooms') region.querySelector('input')?.focus({preventScroll: true});
  }, [show, target]);

  const label = side === 'plan' ? t('Project', 'Projekt') : t('Properties', 'Eigenschaften');
  const body = <>
    <div className="panel-header"
      onPointerDown={e => {
        if (!sheet || (e.target as Element).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {y:e.clientY, height:dialog.current!.offsetHeight, id:e.pointerId};
      }}
      onPointerMove={e => {
        if (drag.current?.id !== e.pointerId) return;
        dialog.current!.style.height = Math.min(innerHeight * 0.9, Math.max(80,drag.current.height + drag.current.y - e.clientY))+'px';
      }}
      onPointerCancel={() => { drag.current = null; dialog.current?.style.removeProperty('height'); }}
      onPointerUp={e => {
        if (drag.current?.id !== e.pointerId) return;
        const dy = e.clientY - drag.current.y;
        drag.current = null;
        dialog.current!.style.removeProperty('height');
        if (dy > 68 && !expanded) close();
        else if (Math.abs(dy) > 24) setExpanded(dy < 0);
        else setExpanded(!expanded);
      }}>
      {sheet && <span className="grip" />}
      {header}
      {mobile && <IconButton icon={X} label={t('Close','Schließen')} onClick={close} />}
    </div>
    <div className="panel-content" ref={scroller}>{children}</div>
  </>;
  if (!mobile) return show ? <aside className={`panel ${side}`} aria-label={label}>{body}</aside> : null;
  return (
    <dialog ref={dialog} data-expanded={expanded} className={`panel ${side}`} aria-label={label}
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="panel-body">{body}</div>
    </dialog>
  );
}

export function Group({ id, title, icon: Icon, count, children, expanded = false }: {
  id: Section; title: string; icon: LucideIcon; count?: number; children: ReactNode; expanded?: boolean;
}) {
  const [open, setOpen] = useState(expanded);
  return (
    <details data-section={id} open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary><Icon size={18}/>{title}{count !== undefined && <span className="count">{count}</span>}<ChevronDown size={16}/></summary>
      <div className="group-body">{children}</div>
    </details>
  );
}
