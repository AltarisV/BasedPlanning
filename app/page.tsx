'use client';

import { Planner, usePlannerController } from './Planner';
import { LeftPanel, RightPanel } from './components/panels';
import EditorWorkspace from './components/editor/EditorWorkspace';

export default function RoomEditor() {
  const controller = usePlannerController();
  return (
    <Planner.Provider value={controller}>
      <main className="planner" data-theme={controller.options.dark ? 'dark' : 'light'}>
        {controller.ready && <>
          <LeftPanel />
          <EditorWorkspace />
          <RightPanel />
        </>}
      </main>
    </Planner.Provider>
  );
}
