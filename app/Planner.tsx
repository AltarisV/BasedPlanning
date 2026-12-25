'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as State from '@/src/model/state';
import type { AppState, ToolMode, MeasurePoint } from '@/src/model/types';
import { saveState, loadState, importStateFromJson } from '@/src/storage/localStorage';
import { NUDGE_AMOUNT, NUDGE_AMOUNT_SHIFT } from './components/constants/editor';

export type Panel = 'plan' | 'properties';
export type Section = 'rooms' | 'library' | 'furniture' | 'settings' | 'files' | 'openings' | 'details';
const defaults = { dark: false, grid: false, snap: false, carry: true };
const prefsKey = 'basedplanning_preferences';

function migrate(plan: AppState & { selectedRoomId?: string }): AppState {
  const base = State.createInitialState();
  return { ...base, ...plan, selectedRoomIds: plan.selectedRoomIds ?? (plan.selectedRoomId ? [plan.selectedRoomId] : []) };
}

export function usePlannerController() {
  const [history, setHistory] = useState(State.createInitialHistory);
  const state = history.present;
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const [german, setGerman] = useState(false);
  const t = useCallback((en: string, de: string) => german ? de : en, [german]);
  const [options, setOptions] = useState(defaults);
  const [fitRequest, setFit] = useState(0);
  const fit = useCallback(() => setFit(i => i + 1), []);
  const [mode, setMode] = useState<ToolMode>('select');
  const [points, setPoints] = useState<MeasurePoint[]>([]);
  const [mobile, setMobile] = useState(true);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [collapsed, setCollapsed] = useState({ plan: false, properties: false });
  const [target, setTarget] = useState<{section: Section} | null>(null);

  useEffect(() => {
    const de = /^de(-|$)/i.test(navigator.language);
    setGerman(de);
    document.documentElement.lang = de ? 'de' : 'en';
    document.title = de ? 'BasedPlanning – Raumplaner' : 'BasedPlanning – Room planner';
    const desktop = window.matchMedia('(min-width: 1024px)');
    const sync = () => { setMobile(!desktop.matches); setPanel(null); };
    sync();
    desktop.addEventListener('change', sync);
    const loaded = loadState();
    setHistory({ past: [], present: migrate(loaded), future: [] });
    try {
      const prefs = JSON.parse(localStorage.getItem(prefsKey) || '{}');
      setOptions({ ...defaults, ...prefs });
    } catch { /* Private browsing can block storage. */ }
    setReady(true);
    return () => desktop.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!ready) return;
    setSaved(saveState(state));
  }, [ready, state]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(prefsKey, JSON.stringify(options)); } catch { /* session only */ }
  }, [ready, options]);

  const update = useCallback((next: AppState | ((s: AppState) => AppState), record = true) => {
    setHistory(prev => {
      const value = typeof next === 'function' ? next(prev.present) : next;
      if (value === prev.present) return prev;
      return record ? State.recordHistory(prev, value) : { ...prev, present: value };
    });
  }, []);
  const undo = useCallback(() => setHistory(State.undo), []);
  const redo = useCallback(() => setHistory(State.redo), []);
  const close = useCallback(() => setPanel(null), []);
  function open(side: Panel, section?: Section) {
    setTarget(section ? {section} : null);
    if (mobile) setPanel(side);
    else setCollapsed(prev => ({ ...prev, [side]: false }));
  }
  function toggle(side: Panel) {
    if (mobile) open(side);
    else setCollapsed(prev => ({ ...prev, [side]: !prev[side] }));
  }
  function tool(next: ToolMode) { setMode(next); setPoints([]); }
  async function importPlan(file: File) {
    try {
      const plan = migrate(await importStateFromJson(file));
      update(plan);
      tool('select');
      fit();
      close();
    } catch {
      alert(t('This file is not a valid floor plan.', 'Diese Datei enthält keinen gültigen Grundriss.'));
    }
  }

  const room = state.selectedRoomIds.length === 1 ? State.getRoomById(state, state.selectedRoomIds[0]) : undefined;
  const item = state.placedObjects?.find(p => p.id === state.selectedObjectId);
  const def = item && state.objectDefs?.find(d => d.id === item.defId);
  function remove() {
    const ids = state.selectedRoomIds;
    if (!item && !ids.length) return;
    const message = item
      ? t(`Delete “${def?.name}”?`, `„${def?.name}“ löschen?`)
      : t(`Delete ${room ? '“' + room.name + '”' : ids.length + ' rooms'} including furniture and openings?`,
          `${room ? '„' + room.name + '“' : ids.length + ' Räume'} samt Möbeln und Öffnungen löschen?`);
    if (!window.confirm(message)) return;
    update(s => item ? State.deleteSelectedObject(s) : State.deleteRooms(s, ids));
    tool('select');
    close();
  }

  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (panel || e.defaultPrevented || (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z' || key === 'y') {
          e.preventDefault();
          if (key === 'y' || e.shiftKey) redo(); else undo();
        } else if (key === 'a') {
          e.preventDefault(); update(State.selectAllRooms, false);
        }
        return;
      }
      if (key === 'backspace' || key === 'delete') { e.preventDefault(); remove(); return; }
      if (key === 'm') tool(mode === 'measure' ? 'select' : 'measure');
      if (key === 'escape') {
        if (mode === 'select') update(State.clearSelection, false);
        tool('select');
      }
      if (!key.startsWith('arrow') || (!item && !state.selectedRoomIds.length)) return;
      e.preventDefault();
      const step = e.shiftKey ? NUDGE_AMOUNT_SHIFT : NUDGE_AMOUNT;
      const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
      const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
      update(s => item ? State.nudgeSelectedObject(s, dx, dy) : State.nudgeSelectedRooms(s, dx, dy, options.carry));
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  });

  return {
    state, update, undo, redo, canUndo: State.canUndo(history), canRedo: State.canRedo(history),
    ready, saved, options, setOptions, t, mode, tool, points, setPoints, fit, fitRequest,
    mobile, panel, open, close, toggle, collapsed, target, room, item, def, remove, importPlan,
  };
}

export const Planner = createContext<ReturnType<typeof usePlannerController> | null>(null);
export function usePlanner() {
  const planner = useContext(Planner);
  if (!planner) throw new Error('Missing planner context');
  return planner;
}
