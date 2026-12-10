import { lazy, Suspense, useMemo, useState } from 'react';
import TopBar, { type TabId } from './components/shell/TopBar';
import HelpDialog from './components/shell/HelpDialog';
import ErrorBoundary from './components/shell/ErrorBoundary';
import Onboarding from './components/onboarding/Onboarding';
import EndingPanel from './components/ending/EndingPanel';
import { useGameStore } from './store/gameStore';
import { computeCompletion } from './lib/completion';
import { content } from './data';
import './styles/app.css';

// 各工作区按需加载：档案室先来，调查墙（React Flow 体积较大）等切到页签时再下载。
// 离线运行时这些 chunk 都是本地文件，不产生网络请求。
const ArchiveRoom = lazy(() => import('./components/archive/ArchiveRoom'));
const IndexHub = lazy(() => import('./components/indices/IndexHub'));
const InvestigationBoard = lazy(() => import('./components/board/InvestigationBoard'));
const ThoughtLog = lazy(() => import('./components/log/ThoughtLog'));

const loading = (
  <div className="empty-state">
    <span className="small">正在展开卷宗…</span>
  </div>
);

export function App() {
  const [tab, setTab] = useState<TabId>('archive');
  // 首次访问才挂载面板：调查墙（React Flow）必须在可见状态下初始化，之后保留挂载以保住视口。
  const [visited, setVisited] = useState<Set<TabId>>(() => new Set<TabId>(['archive']));
  const [helpOpen, setHelpOpen] = useState(false);
  const [endingOpen, setEndingOpen] = useState(false);

  const changeTab = (next: TabId) => {
    setVisited((prev) => (prev.has(next) ? prev : new Set(prev).add(next)));
    setTab(next);
  };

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
        onTabChange={changeTab}
        report={report}
        onOpenEnding={() => setEndingOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        counts={counts}
      />

      <main className="app__body">
        {visited.has('archive') && (
          <div className="app__panel" role="tabpanel" hidden={tab !== 'archive'}>
            <ErrorBoundary>
              <Suspense fallback={loading}>
                <ArchiveRoom />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}
        {visited.has('index') && (
          <div className="app__panel" role="tabpanel" hidden={tab !== 'index'}>
            <ErrorBoundary>
              <Suspense fallback={loading}>
                <IndexHub />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}
        {visited.has('board') && (
          <div className="app__panel" role="tabpanel" hidden={tab !== 'board'}>
            <ErrorBoundary>
              <Suspense fallback={loading}>
                <InvestigationBoard />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}
        {visited.has('log') && (
          <div className="app__panel" role="tabpanel" hidden={tab !== 'log'}>
            <ErrorBoundary>
              <Suspense fallback={loading}>
                <ThoughtLog />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}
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
