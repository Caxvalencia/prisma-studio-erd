import { createStudioBFFClient } from '@prisma/studio-core/data/bff';
import { createPostgresAdapter } from '@prisma/studio-core/data/postgres-core';
import { Studio } from '@prisma/studio-core/ui';
import { Database, Network } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { ErdView } from './components/ErdView';

const TAB_KEY = 'prisma-studio-erd:active-tab:v1';

export function App() {
  const [activeTab, setActiveTab] = useState<'studio' | 'erd'>(() =>
    localStorage.getItem(TAB_KEY) === 'erd' ? 'erd' : 'studio',
  );

  useEffect(() => {
    localStorage.setItem(TAB_KEY, activeTab);
  }, [activeTab]);

  // Memoizar adapter para evitar recargar Prisma Studio al cambiar de pestaña
  const adapter = useMemo(() => {
    const executor = createStudioBFFClient({ url: '/studio' });
    return createPostgresAdapter({ executor });
  }, []);

  return (
    <div className="app-shell">
      <header className="app-topbar">
        <div className="app-brand">
          <Database size={18} />
          <span>Prisma Studio ERD</span>
        </div>

        <nav className="app-tabs" aria-label="Vistas">
          <button
            className={`app-tab ${activeTab === 'studio' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('studio')}
          >
            <Database size={15} />
            <span>Datos (Studio)</span>
          </button>
          <button
            className={`app-tab ${activeTab === 'erd' ? 'is-active' : ''}`}
            onClick={() => {
              if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
              }

              setActiveTab('erd');
            }}
          >
            <Network size={15} />
            <span>Diagramas ERD</span>
          </button>
        </nav>
      </header>

      <main className="app-content">
        <div className={`app-pane ${activeTab === 'studio' ? '' : 'is-hidden'}`}>
          <Studio adapter={adapter} />
        </div>

        {activeTab === 'erd' && (
          <div className="app-pane">
            <ErdView />
          </div>
        )}
      </main>
    </div>
  );
}
