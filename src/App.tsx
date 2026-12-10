import { useMemo, useState } from 'react';
import TopBar, { type TabId } from './components/shell/TopBar';
import HelpDialog from './components/shell/HelpDialog';
import ArchiveRoom from './components/archive/ArchiveRoom';
import IndexHub from './components/indices/IndexHub';
import InvestigationBoard from './components/board/InvestigationBoard';
import ThoughtLog from './components/log/ThoughtLog';
import Onboarding from './components/onboarding/Onboarding';
import EndingPanel from './components/ending/EndingPanel';
import { useGameStore } from './store/gameStore';
import { computeCompletion } from './lib/completion';
import { content } from './data';
import './styles/app.css';

export function App() {
  const [tab, setTab] = useState<TabId>('archive');
  const [helpOpen, setHelpOpen] = useState(false);
  const [endingOpen, setEndingOpen] = useState(false);

  const readArchiveIds = useGameStore((s) => s.readArchiveIds);
  const items = useGameStore((s) => s.items);
  const edges = useGameStore((s) => s.edges);
  const hypotheses = useGameStore((s) => s.hypotheses);
  const extractedEvidenceIds = useGameStore((s) => s.extractedEvidenceIds);
  const log = useGameStore((s) => s.log);
  const introSeen = useGameStore((s) => s.introSeen);
  const setIntroSeen = useGameStore((s) => s.setIntroSeen);

  const report = useMemo(
    () => computeCompletion({ items, edges, hypotheses, extractedEvidenceIds }),
    [items, edges, hypotheses, extractedEvidenceIds],
  );

  const counts = {
    readArchives: readArchiveIds.length,
    boardItems: Object.keys(items).length,
    hypotheses: Object.values(hypotheses).filter((h) => h.status !== 'abandoned').length,
    log: log.length,
  };

  return (
    <div className="app">
      <TopBar
        activeTab={tab}
        onTabChange={setTab}
        report={report}
        onOpenEnding={() => setEndingOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        counts={counts}
      />

      <main className="app__body">
        <div className="app__panel" role="tabpanel" hidden={tab !== 'archive'}>
          <ArchiveRoom />
        </div>
        <div className="app__panel" role="tabpanel" hidden={tab !== 'index'}>
          <IndexHub />
        </div>
        <div className="app__panel" role="tabpanel" hidden={tab !== 'board'}>
          <InvestigationBoard />
        </div>
        <div className="app__panel" role="tabpanel" hidden={tab !== 'log'}>
          <ThoughtLog />
        </div>
      </main>

      <footer className="statusbar">
        <span>
          共 {content.archives.length} 份档案 · {content.evidence.length} 条证据 · 已读{' '}
          {counts.readArchives} · 墙上 {counts.boardItems} 件 · 假设 {counts.hypotheses} 个
        </span>
        <span className="statusbar__save">自动存档于本机</span>
      </footer>

      {!introSeen && <Onboarding onDone={() => setIntroSeen(true)} />}
      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
      {endingOpen && <EndingPanel report={report} onClose={() => setEndingOpen(false)} />}
    </div>
  );
}

export default App;
