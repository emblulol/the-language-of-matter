import type { CompletionReport } from '../../types';
import { content } from '../../data';

export type TabId = 'archive' | 'index' | 'board' | 'log';

const TABS: { id: TabId; label: string; hint: string }[] = [
  { id: 'archive', label: '档案室', hint: '阅读原始材料，从中提取证据' },
  { id: 'index', label: '索引', hint: '时间线、人物、实验与理论' },
  { id: 'board', label: '调查墙', hint: '摆放证据、建立连接、提出假设' },
  { id: 'log', label: '思想日志', hint: '记录问题、假设与修正过程' },
];

export interface TopBarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  report: CompletionReport;
  onOpenEnding: () => void;
  onOpenHelp: () => void;
  counts: {
    readArchives: number;
    boardItems: number;
    hypotheses: number;
    log: number;
  };
  /** 返回游戏首页（设计文档：首页与内部工作区分层） */
  onGoHome?: () => void;
  /** 打开 / 收起线索板（ARG 式调查：跨工作区常驻的侧栏） */
  onOpenClues?: () => void;
  /** 线索板中的卡片数（摘录 + 已提取证据） */
  clueCount?: number;
  clueOpen?: boolean;
}

export function TopBar({
  activeTab,
  onTabChange,
  report,
  onOpenEnding,
  onOpenHelp,
  onGoHome,
  onOpenClues,
  clueCount,
  clueOpen,
  counts,
}: TopBarProps) {
  const percent = Math.round((report.metCount / report.total) * 100);
  const badgeFor = (id: TabId): string | undefined => {
    if (id === 'archive') return `${counts.readArchives}/${content.archives.length}`;
    if (id === 'board') return String(counts.boardItems);
    if (id === 'log') return String(counts.log);
    if (id === 'index') return String(content.people.length);
    return undefined;
  };

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <div className="topbar__mark" aria-hidden="true">
          物
        </div>
        <div className="topbar__titles">
          <h1 className="topbar__title">物质的语言</h1>
          <p className="topbar__chapter">{content.chapter.title}</p>
        </div>
        {onGoHome && (
          <button
            type="button"
            className="topbar__home"
            onClick={onGoHome}
            title="返回游戏首页"
            data-testid="go-home"
          >
            ← 首页
          </button>
        )}
      </div>

      <nav className="topbar__tabs" role="tablist" aria-label="工作区">
        <div className="tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              className="tabs__tab"
              aria-selected={activeTab === tab.id}
              title={tab.hint}
              onClick={() => onTabChange(tab.id)}
            >
              {tab.label}
              {badgeFor(tab.id) && <span className="tabs__count">{badgeFor(tab.id)}</span>}
            </button>
          ))}
        </div>
      </nav>

      <div className="topbar__actions">
        {onOpenClues && (
          <button
            type="button"
            className={`topbar__clues${clueOpen ? ' topbar__clues--open' : ''}`}
            onClick={onOpenClues}
            aria-expanded={clueOpen}
            aria-controls="clue-board"
            title="打开线索板：你摘录与提取的材料都在这里"
            data-testid="toggle-clue-board"
          >
            <span className="topbar__clues-label">线索板</span>
            <span className="topbar__clues-count">{clueCount ?? 0}</span>
          </button>
        )}
        <button
          type="button"
          className="topbar__progress"
          onClick={onOpenEnding}
          title="查看你目前建立起来的认识网络"
        >
          <span className="topbar__progress-label">
            认识网络 <strong>{report.metCount}</strong>/{report.total}
          </span>
          <span className="topbar__progress-bar" aria-hidden="true">
            <span className="topbar__progress-fill" style={{ width: `${percent}%` }} />
          </span>
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={onOpenHelp}>
          帮助
        </button>
      </div>
    </header>
  );
}

export default TopBar;
