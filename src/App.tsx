import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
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
const HomePage = lazy(() => import('./components/home/HomePage'));
const ArchiveRoom = lazy(() => import('./components/archive/ArchiveRoom'));
const IndexHub = lazy(() => import('./components/indices/IndexHub'));
const InvestigationBoard = lazy(() => import('./components/board/InvestigationBoard'));
const ThoughtLog = lazy(() => import('./components/log/ThoughtLog'));
const ClueBoard = lazy(() => import('./components/clue/ClueBoard'));

const loading = (
  <div className="empty-state">
    <span className="small">正在展开卷宗…</span>
  </div>
);

type View = 'home' | 'game';

export function App() {
  const [view, setView] = useState<View>('home');
  const [initialArchiveId, setInitialArchiveId] = useState<string | undefined>(undefined);
  const [tab, setTab] = useState<TabId>('archive');
  // 首次访问才挂载面板：调查墙（React Flow）必须在可见状态下初始化，之后保留挂载以保住视口。
  const [visited, setVisited] = useState<Set<TabId>>(() => new Set<TabId>(['archive']));
  const [helpOpen, setHelpOpen] = useState(false);
  const [endingOpen, setEndingOpen] = useState(false);
  const [clueOpen, setClueOpen] = useState(false);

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
  const excerpts = useGameStore((s) => s.excerpts);
  const traceTarget = useGameStore((s) => s.traceTarget);
  const introSeen = useGameStore((s) => s.introSeen);
  const setIntroSeen = useGameStore((s) => s.setIntroSeen);

  // 线索板里点击「回到原文」：切到档案室并关闭抽屉，由 ArchiveRoom 根据 traceTarget 定位。
  useEffect(() => {
    if (!traceTarget) return;
    setVisited((prev) => (prev.has('archive') ? prev : new Set(prev).add('archive')));
    setTab('archive');
  }, [traceTarget]);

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

  /** 首页 → 游戏。保留已有存档，仅在指定档案时把该档案设为初始打开项。 */
  const enterGame = (options?: { archiveId?: string }) => {
    setInitialArchiveId(options?.archiveId);
    if (options?.archiveId) {
      setVisited((prev) => (prev.has('archive') ? prev : new Set(prev).add('archive')));
      setTab('archive');
    }
    setView('game');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goHome = () => {
    setView('home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (view === 'home') {
    const hasProgress =
      readArchiveIds.length > 0 ||
      extractedEvidenceIds.length > 0 ||
      Object.keys(hypotheses).length > 0 ||
      Object.keys(items).length > 0;
    return (
      <Suspense
        fallback={
          <div
            style={{
              minHeight: '100vh',
              background: '#14120f',
              color: '#c9c2b4',
              display: 'grid',
              placeItems: 'center',
              fontFamily: 'Georgia, serif',
              letterSpacing: '0.2em',
            }}
          >
            物质的语言 · THE LANGUAGE OF MATTER
          </div>
        }
      >
        <HomePage
          onEnterGame={enterGame}
          progress={{
            hasProgress,
            readCount: readArchiveIds.length,
            extractedCount: extractedEvidenceIds.length,
            hypothesisCount: Object.keys(hypotheses).length,
            boardCount: Object.keys(items).length,
          }}
        />
      </Suspense>
    );
  }

  const clueCount =
    Object.keys(excerpts).length + extractedEvidenceIds.length;

  /** 线索板卡片 → 回到原文：切换到档案室并让阅读器定位；关闭抽屉避免遮挡。 */
  const traceToSource = (archiveId: string, quote: string, block?: number) => {
    useGameStore.getState().requestTrace(archiveId, quote, block);
    setClueOpen(false);
  };

  return (
    <div className="app">
      <TopBar
        activeTab={tab}
        onTabChange={changeTab}
        report={report}
        onOpenEnding={() => setEndingOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onGoHome={goHome}
        onOpenClues={() => setClueOpen((open) => !open)}
        clueCount={clueCount}
        clueOpen={clueOpen}
        counts={counts}
      />

      <main className="app__body">
        {visited.has('archive') && (
          <div className="app__panel" role="tabpanel" hidden={tab !== 'archive'}>
            <ErrorBoundary>
              <Suspense fallback={loading}>
                <ArchiveRoom
                  initialArchiveId={initialArchiveId}
                  onOpenClueBoard={() => setClueOpen(true)}
                />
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
          {counts.readArchives} · 墙上 {counts.boardItems} 件 · 线索 {clueCount} 条 · 假设{' '}
          {counts.hypotheses} 个
        </span>
        <span className="statusbar__save">自动存档于本机</span>
      </footer>

      {!introSeen && <Onboarding onDone={() => setIntroSeen(true)} />}
      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
      {endingOpen && <EndingPanel report={report} onClose={() => setEndingOpen(false)} />}
      {clueOpen && (
        <ErrorBoundary>
          <Suspense fallback={null}>
            <ClueBoard
              open={clueOpen}
              onClose={() => setClueOpen(false)}
              onTrace={traceToSource}
              onGoToBoard={() => {
                setClueOpen(false);
                changeTab('board');
              }}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}

export default App;
