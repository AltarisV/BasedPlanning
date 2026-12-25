'use client';

import React from 'react';
import { AppState, ToolMode } from '../../../src/model/types';

interface EditorToolbarFullProps {
  appState: AppState;
  toolMode: ToolMode;
  measureDistance: number | null;
  allRoomsLocked: boolean;
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onSelectTool: () => void;
  onMeasureTool: () => void;
  onToggleLockAll: () => void;
  onToggleLeftPanel?: () => void;
  onToggleRightPanel?: () => void;
  onCollapseLeftPanel: () => void;
  onCollapseRightPanel: () => void;
  onDeleteAllObjects: () => void;
}

export default function EditorToolbarFull({
  appState,
  toolMode,
  measureDistance,
  allRoomsLocked,
  leftPanelCollapsed,
  rightPanelCollapsed,
  onZoomIn,
  onZoomOut,
  onResetView,
  onSelectTool,
  onMeasureTool,
  onToggleLockAll,
  onToggleLeftPanel,
  onToggleRightPanel,
  onCollapseLeftPanel,
  onCollapseRightPanel,
  onDeleteAllObjects,
}: EditorToolbarFullProps) {
  return (
    <div className="relative z-20 flex shrink-0 items-center justify-between @2xl:justify-start gap-1 @sm:gap-2 @2xl:gap-3 bg-white border-b border-slate-200 px-1 @min-[360px]:px-2 @2xl:px-4 py-2 touch-manipulation">
      {/* Mobile menu button - left panel */}
      {onToggleLeftPanel && (
        <button
          onClick={onToggleLeftPanel}
          className="lg:hidden size-9 @min-[360px]:size-10 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
          title="Menu"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12h18M3 6h18M3 18h18"/>
          </svg>
        </button>
      )}

      {/* Zoom Controls */}
      <div className="flex items-center @sm:gap-0.5 bg-slate-100 rounded-lg p-0.5">
        <button
          onClick={onZoomOut}
          aria-label="Zoom out"
          className="size-9 @min-[360px]:size-10 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm text-slate-600 font-medium transition-colors"
        >
          −
        </button>
        <button
          onClick={onResetView}
          title="Reset view"
          aria-label="Reset view"
          className="text-xs @sm:text-sm font-medium text-slate-600 w-10 @min-[360px]:w-11 @sm:w-12 h-9 @min-[360px]:h-10 text-center rounded-md hover:bg-white"
        >
          {Math.round(appState.zoom * 100)}%
        </button>
        <button
          onClick={onZoomIn}
          aria-label="Zoom in"
          className="size-9 @min-[360px]:size-10 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm text-slate-600 font-medium transition-colors"
        >
          +
        </button>
      </div>
      
      <button
        onClick={onResetView}
        className="hidden @min-[800px]:block whitespace-nowrap px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
      >
        Reset View
      </button>

      <div className="hidden @min-[800px]:block w-px h-6 bg-slate-200 mx-1"></div>

      {/* Tool mode buttons */}
      <div className="flex items-center @sm:gap-0.5 bg-slate-100 rounded-lg p-0.5">
        <button
          onClick={onSelectTool}
          className={`size-9 @min-[360px]:size-10 @2xl:w-auto @2xl:px-3 rounded-md text-sm font-medium flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer ${
            toolMode === 'select' 
              ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-200' 
              : 'text-slate-600 hover:bg-slate-200 hover:text-slate-800 active:bg-slate-300'
          }`}
          aria-pressed={toolMode === 'select'}
          title="Select tool (Esc)"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/></svg>
          <span className="hidden @2xl:inline">Select</span>
        </button>
        <button
          onClick={onMeasureTool}
          className={`size-9 @min-[360px]:size-10 @2xl:w-auto @2xl:px-3 rounded-md text-sm font-medium flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer ${
            toolMode === 'measure' 
              ? 'bg-white text-amber-600 shadow-sm ring-1 ring-slate-200' 
              : 'text-slate-600 hover:bg-slate-200 hover:text-slate-800 active:bg-slate-300'
          }`}
          aria-pressed={toolMode === 'measure'}
          title="Measure tool (M)"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12h20M2 12l4-4m-4 4l4 4m16-4l-4-4m4 4l-4 4"/></svg>
          <span className="hidden @2xl:inline">Measure</span>
        </button>
        <button
          onClick={onToggleLockAll}
          className={`size-9 @min-[360px]:size-10 @2xl:w-auto @2xl:px-3 rounded-md text-sm font-medium flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer ${
            allRoomsLocked 
              ? 'bg-white text-amber-600 shadow-sm ring-1 ring-slate-200' 
              : 'text-slate-600 hover:bg-slate-200 hover:text-slate-800 active:bg-slate-300'
          }`}
          aria-pressed={allRoomsLocked}
          title={allRoomsLocked ? "Unlock all rooms" : "Lock all rooms"}
        >
          {allRoomsLocked ? (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zM9 8V6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9z"/>
            </svg>
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h2c0-1.66 1.34-3 3-3s3 1.34 3 3v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm0 12H6V10h12v10zm-6-3c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z"/>
            </svg>
          )}
          <span className="hidden @2xl:inline">{allRoomsLocked ? 'Locked' : 'Lock'}</span>
        </button>
      </div>

      {/* Show measurement result */}
      {measureDistance !== null && (
        <div className="pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-xs sm:text-sm font-medium text-amber-700 flex items-center gap-1 sm:gap-2">
          <svg className="w-4 h-4 hidden @2xl:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12h20M2 12l4-4m-4 4l4 4m16-4l-4-4m4 4l-4 4"/></svg>
          {measureDistance.toFixed(1)}cm
        </div>
      )}

      {measureDistance === null && appState.selectedRoomIds.length > 1 && (
        <span className="pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 rounded-lg bg-blue-50 text-blue-700 px-3 py-1.5 text-xs">{appState.selectedRoomIds.length} rooms</span>
      )}

      <div className="ml-auto hidden @min-[1080px]:flex items-center gap-4 text-xs text-slate-400">
        <span>Scroll to zoom</span>
        <span className="text-slate-300">•</span>
        <span>M for measure</span>
      </div>

      {/* Delete All Objects button */}
      {((appState.objectDefs?.length ?? 0) > 0 || (appState.placedObjects?.length ?? 0) > 0) && (
        <button
          onClick={onDeleteAllObjects}
          className="hidden @lg:flex items-center gap-1.5 px-3 h-10 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          title="Delete all objects"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
            <line x1="10" y1="11" x2="10" y2="17"/>
            <line x1="14" y1="11" x2="14" y2="17"/>
          </svg>
          <span className="hidden @min-[928px]:inline">Delete Objects</span>
        </button>
      )}

      {/* Panel collapse buttons (desktop) */}
      <div className="hidden lg:flex items-center gap-1 ml-auto">
        <button
          onClick={onCollapseLeftPanel}
          className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
            leftPanelCollapsed 
              ? 'bg-blue-100 text-blue-600' 
              : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
          }`}
          title={leftPanelCollapsed ? "Show left panel" : "Hide left panel"}
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M9 3v18"/>
          </svg>
        </button>
        <button
          onClick={onCollapseRightPanel}
          className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
            rightPanelCollapsed 
              ? 'bg-blue-100 text-blue-600' 
              : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
          }`}
          title={rightPanelCollapsed ? "Show right panel" : "Hide right panel"}
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M15 3v18"/>
          </svg>
        </button>
      </div>

      {/* Mobile menu button - right panel (properties) */}
      {onToggleRightPanel && (
        <button
          onClick={onToggleRightPanel}
          className="lg:hidden @2xl:ml-auto size-9 @min-[360px]:size-10 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
          title="Properties"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3v1m0 16v1m-8-9H3m18 0h-1m-2.636-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707"/>
            <circle cx="12" cy="12" r="4"/>
          </svg>
        </button>
      )}
    </div>
  );
}
