import { useEffect, useState } from 'react'
import useStore from './hooks/useStore'
import Sidebar from './components/Sidebar'
import ChatArea from './components/ChatArea'
import SettingsModal from './components/SettingsModal'
import InitWizard from './components/InitWizard'
import IntegrationsModal from './components/IntegrationsModal'
import TopBar from './components/TopBar'

export default function App() {
  const { status, initProgress, wizardSkipped, settingsOpen, integrationsOpen, docsPath, fetchStatus, fetchKbList, fetchLlmConfig } = useStore()

  useEffect(() => {
    fetchStatus()
    fetchKbList()
    fetchLlmConfig()
  }, [])

  const showWizard = !wizardSkipped && (!docsPath || initProgress || (status.mode !== 'direct' && !status.ragflow))

  return (
    <div className="h-screen flex flex-col bg-surface-950 overflow-hidden">
      {showWizard ? (
        <InitWizard />
      ) : (
        <>
          <TopBar />
          <div className="flex flex-1 overflow-hidden">
            <Sidebar />
            <main className="flex-1 flex flex-col min-w-0">
              <div className="flex-1 overflow-hidden">
                <ChatArea />
              </div>
            </main>
          </div>
          {settingsOpen && <SettingsModal />}
          {integrationsOpen && <IntegrationsModal />}
        </>
      )}
    </div>
  )
}
