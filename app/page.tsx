'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AppState, HistoryState, ToolMode, MeasurePoint, WallSide, WallOpening, OpeningType } from '@/src/model/types';
import * as State from '@/src/model/state';
import { saveState, loadState, exportStateAsJson, importStateFromJson } from '@/src/storage/localStorage';

// Components
import { LeftPanel, RightPanel } from './components/panels';
import EditorWorkspace from './components/editor/EditorWorkspace';
import { NUDGE_AMOUNT, NUDGE_AMOUNT_SHIFT } from './components/constants/editor';

/**
 * Main room editor component with three-panel layout:
 * - Left: Add room form + global settings
 * - Center: SVG editor with pan, zoom, drag
 * - Right: Selected room properties
 */
export default function RoomEditor() {
  // History state for undo/redo
  const [history, setHistory] = useState<HistoryState>(() => State.createInitialHistory());
  const appState = history.present;
  
  // Tool mode state
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [measurePoints, setMeasurePoints] = useState<MeasurePoint[]>([]);
  
  // Mobile panel visibility
  const [leftPanelOpen, setLeftPanelOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  
  // Desktop panel collapsed state
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);

  // Helper to update state with history tracking
  const updateState = useCallback((newState: AppState, recordInHistory = true) => {
    setHistory((prev) => {
      if (recordInHistory) {
        return State.recordHistory(prev, newState);
      }
      return { ...prev, present: newState };
    });
  }, []);
  
  // Undo/Redo handlers
  const handleUndo = useCallback(() => setHistory((prev) => State.undo(prev)), []);
  const handleRedo = useCallback(() => setHistory((prev) => State.redo(prev)), []);

  // Room selection handler
  const handleSelectRoom = useCallback((roomId: string | null, addToSelection = false) => {
    if (roomId === null) {
      updateState(State.clearSelection(appState), false);
    } else if (addToSelection) {
      updateState(State.toggleRoomSelection(appState, roomId), false);
    } else {
      updateState(State.selectRoom(appState, roomId), false);
    }
  }, [appState, updateState]);

  // Load state from localStorage on mount
  useEffect(() => {
    const loaded = loadState() as any;
    const migratedState: AppState = {
      ...loaded,
      selectedRoomIds: loaded.selectedRoomIds ?? (loaded.selectedRoomId ? [loaded.selectedRoomId] : []),
    };
    setHistory({ past: [], present: migratedState, future: [] });
  }, []);

  // Save state to localStorage on change
  useEffect(() => { saveState(appState); }, [appState]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); handleUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); handleRedo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') { e.preventDefault(); updateState(State.selectAllRooms(appState), false); return; }
      
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (appState.selectedObjectId) { e.preventDefault(); updateState(State.deleteSelectedObject(appState)); return; }
        if (appState.selectedRoomIds.length > 0) { e.preventDefault(); updateState(State.deleteRooms(appState, appState.selectedRoomIds)); }
        return;
      }

      const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
      if (arrowKeys.includes(e.key)) {
        // Nudge selected object
        if (appState.selectedObjectId) {
          e.preventDefault();
          const amount = e.shiftKey ? NUDGE_AMOUNT_SHIFT : NUDGE_AMOUNT;
          let dx = 0, dy = 0;
          if (e.key === 'ArrowUp') dy = -amount;
          if (e.key === 'ArrowDown') dy = amount;
          if (e.key === 'ArrowLeft') dx = -amount;
          if (e.key === 'ArrowRight') dx = amount;
          updateState(State.nudgeSelectedObject(appState, dx, dy));
          return;
        }
        // Nudge selected rooms
        if (appState.selectedRoomIds.length > 0) {
          e.preventDefault();
          const amount = e.shiftKey ? NUDGE_AMOUNT_SHIFT : NUDGE_AMOUNT;
          let dx = 0, dy = 0;
          if (e.key === 'ArrowUp') dy = -amount;
          if (e.key === 'ArrowDown') dy = amount;
          if (e.key === 'ArrowLeft') dx = -amount;
          if (e.key === 'ArrowRight') dx = amount;
          updateState(State.nudgeSelectedRooms(appState, dx, dy));
          return;
        }
      }

      if (e.key === 'm' || e.key === 'M') { e.preventDefault(); setToolMode(toolMode === 'measure' ? 'select' : 'measure'); setMeasurePoints([]); return; }
      if (e.key === 'Escape') {
        if (toolMode !== 'select') { setToolMode('select'); setMeasurePoints([]); }
        else { updateState(State.clearSelection(appState), false); }
        return;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [appState, handleUndo, handleRedo, updateState, toolMode]);

  // Room handlers
  const handleAddRoom = (name: string, widthCm: number, heightCm: number) => updateState(State.addRoom(appState, name, widthCm, heightCm));
  const handleDeleteRoom = (roomId: string) => updateState(State.deleteRoom(appState, roomId));
  const handleDeleteSelected = () => {
    if (appState.selectedObjectId) updateState(State.deleteSelectedObject(appState));
    else if (appState.selectedRoomIds.length > 0) updateState(State.deleteRooms(appState, appState.selectedRoomIds));
  };
  const handleUpdateRoomName = (roomId: string, name: string) => updateState(State.updateRoomName(appState, roomId, name));
  const handleUpdateRoomDimensions = (roomId: string, widthCm: number, heightCm: number) => updateState(State.updateRoomDimensions(appState, roomId, widthCm, heightCm));
  const handleUpdateGlobalWallThickness = (thickness: number) => updateState(State.updateGlobalWallThickness(appState, thickness));
  const handleUpdateRoomWallThickness = (roomId: string, wallThickness: any) => updateState(State.updateRoomWallThickness(appState, roomId, wallThickness));
  const handleUpdateRoomWallLengths = (roomId: string, wallLengths: any) => updateState(State.updateRoomWallLengths(appState, roomId, wallLengths));

  // Object handlers
  const handleAddObjectDef = (name: string, widthCm: number, heightCm: number) => updateState(State.addObjectDef(appState, name, widthCm, heightCm));
  const handlePlaceObjectDef = (defId: string) => {
    const def = appState.objectDefs?.find((d) => d.id === defId);
    const selectedRoomId = appState.selectedRoomIds[0];
    const room = selectedRoomId ? State.getRoomById(appState, selectedRoomId) : undefined;
    if (!def || !room) return;
    const xCm = room.xCm + (room.widthCm - def.widthCm) / 2;
    const yCm = room.yCm + (room.heightCm - def.heightCm) / 2;
    updateState(State.placeObject(appState, defId, room.id, xCm, yCm));
  };
  const handleDuplicatePlaced = (placedId: string) => updateState(State.duplicatePlacedObject(appState, placedId));

  // Door/Window handlers
  const handleAddOpening = (roomId: string, wall: WallSide, positionCm: number, widthCm: number, type: OpeningType) => updateState(State.addWallOpening(appState, roomId, wall, type, positionCm, widthCm));
  const handleUpdateDoor = (openingId: string, updates: Partial<WallOpening>) => updateState(State.updateWallOpening(appState, openingId, updates.positionCm, updates.widthCm, updates.type, updates.swingSide, updates.swingDirection));
  const handleDeleteDoor = (openingId: string) => updateState(State.deleteWallOpening(appState, openingId));

  // Export/Import
  const handleExport = () => exportStateAsJson(appState);
  const handleImport = async (file: File) => {
    try {
      const imported = await importStateFromJson(file) as any;
      const migratedState: AppState = { ...imported, selectedRoomIds: imported.selectedRoomIds ?? (imported.selectedRoomId ? [imported.selectedRoomId] : []) };
      setHistory({ past: [], present: migratedState, future: [] });
    } catch (error) { alert('Failed to import file: ' + (error as Error).message); }
  };

  // Computed values
  const measureDistance = useMemo(() => {
    if (measurePoints.length !== 2) return null;
    const [p1, p2] = measurePoints;
    return Math.sqrt((p2.xCm - p1.xCm) ** 2 + (p2.yCm - p1.yCm) ** 2);
  }, [measurePoints]);

  const selectedRoom = appState.selectedRoomIds.length === 1 ? State.getRoomById(appState, appState.selectedRoomIds[0]) : undefined;

  return (
    <div className="h-dvh flex overflow-hidden bg-slate-100" ref={containerRef} tabIndex={-1}>
      {/* Left Panel */}
      <LeftPanel
        appState={appState}
        history={history}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onAddRoom={handleAddRoom}
        onUpdateGlobalWallThickness={handleUpdateGlobalWallThickness}
        onExport={handleExport}
        onImport={handleImport}
        onAddObjectDef={handleAddObjectDef}
        onPlaceObjectDef={handlePlaceObjectDef}
        onSelectRoom={handleSelectRoom}
        onSelectObject={(objectId) => updateState(State.selectObject(appState, objectId), false)}
        onDuplicatePlaced={handleDuplicatePlaced}
        onRotatePlaced={(objectId, rotation) => updateState(State.updatePlacedObjectRotation(appState, objectId, rotation))}
        isMobileOpen={leftPanelOpen}
        isCollapsed={leftPanelCollapsed}
        onClose={() => setLeftPanelOpen(false)}
      />

      {/* Center Panel: SVG Editor */}
      <EditorWorkspace
        updateState={updateState}
        measurePoints={measurePoints}
        setMeasurePoints={setMeasurePoints}
        appState={appState}
        toolMode={toolMode}
        measureDistance={measureDistance}
        allRoomsLocked={State.areAllRoomsLocked(appState)}
        leftPanelCollapsed={leftPanelCollapsed}
        rightPanelCollapsed={rightPanelCollapsed}
        onSelectTool={() => { setToolMode('select'); setMeasurePoints([]); }}
        onMeasureTool={() => { setToolMode('measure'); setMeasurePoints([]); }}
        onToggleLockAll={() => updateState(State.setAllRoomsLocked(appState, !State.areAllRoomsLocked(appState)))}
        onToggleLeftPanel={() => setLeftPanelOpen(prev => !prev)}
        onToggleRightPanel={() => setRightPanelOpen(prev => !prev)}
        onCollapseLeftPanel={() => setLeftPanelCollapsed(prev => !prev)}
        onCollapseRightPanel={() => setRightPanelCollapsed(prev => !prev)}
        onDeleteAllObjects={() => {
          if (window.confirm('Delete ALL objects? This will remove all placed objects and all object definitions. This cannot be undone.')) {
            updateState(State.deleteAllObjects(appState));
          }
        }}
      />

      {/* Right Panel */}
      <RightPanel
        appState={appState}
        selectedRoom={selectedRoom}
        onUpdateRoomName={handleUpdateRoomName}
        onUpdateRoomDimensions={handleUpdateRoomDimensions}
        onUpdateRoomWallThickness={handleUpdateRoomWallThickness}
        onUpdateRoomWallLengths={handleUpdateRoomWallLengths}
        onDeleteRoom={handleDeleteRoom}
        onDeleteSelected={handleDeleteSelected}
        onToggleRoomLock={(roomId) => updateState(State.toggleRoomLock(appState, roomId))}
        onAddOpening={handleAddOpening}
        onUpdateDoor={handleUpdateDoor}
        onDeleteDoor={handleDeleteDoor}
        onUpdatePlacedObjectPosition={(objectId, x, y) => updateState(State.updatePlacedObjectPosition(appState, objectId, x, y))}
        onUpdatePlacedObjectRotation={(objectId, rotation) => updateState(State.updatePlacedObjectRotation(appState, objectId, rotation))}
        onUpdatePlacedObjectRoom={(objectId, roomId) => updateState(State.updatePlacedObjectRoom(appState, objectId, roomId))}
        onUpdatePlacedObjectSize={(objectId, width, height) => updateState(State.updatePlacedObjectSize(appState, objectId, width, height))}
        isMobileOpen={rightPanelOpen}
        isCollapsed={rightPanelCollapsed}
        onClose={() => setRightPanelOpen(false)}
      />

    </div>
  );
}
