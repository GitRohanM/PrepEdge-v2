import React, { useState } from 'react';
import { TopBar } from './components/TopBar';
import { MockInterviewSetup } from './components/MockInterviewSetup';
import { Sidebar } from './components/Sidebar';
export function App() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  return (
    <div className="flex h-screen overflow-hidden bg-[#f8f9fc]">
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)} />
      

      <div className="flex-1 flex flex-col relative overflow-hidden">
        <TopBar onOpenSidebar={() => setIsMobileSidebarOpen(true)} />
        <main className="flex-1 relative overflow-y-auto">
          <MockInterviewSetup />
        </main>
      </div>
    </div>);

}