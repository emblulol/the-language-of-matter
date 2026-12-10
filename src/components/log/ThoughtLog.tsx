/**
 * 思想日志 —— 设计文档 §6.4 / §10.1：
 * 记录问题、假设历史、理论修正与未解决问题。
 *
 * 这里只呈现「玩家自己的认识」：日志条目由 store 自动写入，本面板负责
 * 手动补写笔记/问题、按类型筛选、回看假设的修订历史，并把未解决问题集中起来。
 */
import { useMemo, useState } from 'react';
import type { NoteKind, ThoughtLogEntry, ThoughtLogKind } from '../../types';
import { archiveById, content, evidenceById } from '../../data';
import {
  HYPOTHESIS_STATUS_LABELS,
  NOTE_KIND_LABELS,
  THOUGHT_LOG_LABELS,
} from '../../lib/labels';
import { hypothesisList } from '../../lib/selectors';
import { useGameStore } from '../../store/gameStore';
import { Collapsible, EmptyState } from '../ui/atoms';
import './log.css';

const LOG_KINDS: ThoughtLogKind[] = ['question', 'hypothesis', 'revision', 'discovery', 'unresolved'];

const LOG_PLACEHOLDERS: Record<NoteKind, string> = {
  question: '写下你现在还回答不了的问题，例如：如果燃烧是燃素逸出，为什么金属会变重？',
  note: '写下一条观察或想法，例如：舍勒和普利斯特里制得的是同一种气体吗？',
};

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/** 时间戳 → "10月21日 14:05" */
function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad2(date.getHours())}:${pad2(
    date.getMinutes(),
  )}`;
}

/** 日志里的 refs 只存 id，这里把它翻译成可读标题。 */
function refLabel(
  refId: string,
  hypotheses: Record<string, { title: string }>,
  notes: Record<string, { text: string }>,
): string | undefined {
  const hypothesis = hypotheses[refId];
  if (hypothesis) return `假设：${hypothesis.title}`;
  const note = notes[refId];
  if (note) return `笔记：${note.text.length > 14 ? `${note.text.slice(0, 14)}…` : note.text}`;
  const evidence = evidenceById(refId);
  if (evidence) return `证据：${evidence.label}`;
  const archive = archiveById(refId);
  if (archive) return `档案：${archive.title}`;
  return undefined;
}

export function ThoughtLog() {
  const log = useGameStore((state) => state.log);
  const notes = useGameStore((state) => state.notes);
  const hypotheses = useGameStore((state) => state.hypotheses);

  const addNote = useGameStore((state) => state.addNote);
  const updateNote = useGameStore((state) => state.updateNote);
  const deleteLogEntry = useGameStore((state) => state.deleteLogEntry);

  const [kind, setKind] = useState<NoteKind>('note');
  const [text, setText] = useState('');
  const [archiveId, setArchiveId] = useState('');
  const [filter, setFilter] = useState<ThoughtLogKind | 'all'>('all');
  const [expandedHypothesis, setExpandedHypothesis] = useState<string | null>(null);

  const entries: ThoughtLogEntry[] = useMemo(
    () =>
      [...log]
        .sort((a, b) => b.createdAt - a.createdAt)
        .filter((entry) => filter === 'all' || entry.kind === filter),
    [log, filter],
  );

  const hypothesesList = useMemo(() => hypothesisList(hypotheses), [hypotheses]);
  const unresolved = useMemo(
    () =>
      Object.values(notes)
        .filter((note) => note.kind === 'question' && !note.resolved)
        .sort((a, b) => b.createdAt - a.createdAt),
    [notes],
  );

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    addNote(kind, trimmed, archiveId || undefined);
    setText('');
    setArchiveId('');
  };

  return (
    <div className="thought-log" data-testid="thought-log">
      <aside className="log-side">
        <section className="log-compose">
          <div className="section-title">写一条新记录</div>

          <div className="kind-toggle" role="group" aria-label="记录类型">
            {(['note', 'question'] as NoteKind[]).map((option) => (
              <button
                key={option}
                type="button"
                className={`btn btn--small${kind === option ? ' btn--active' : ''}`}
                aria-pressed={kind === option}
                data-testid={`log-kind-${option}`}
                onClick={() => setKind(option)}
              >
                {NOTE_KIND_LABELS[option]}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="log-new-text">内容</label>
            <textarea
              id="log-new-text"
              className="textarea"
              data-testid="log-input"
              placeholder={LOG_PLACEHOLDERS[kind]}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="log-new-archive">关联档案（可选）</label>
            <select
              id="log-new-archive"
              className="select"
              data-testid="log-archive"
              value={archiveId}
              onChange={(event) => setArchiveId(event.target.value)}
            >
              <option value="">不关联档案</option>
              {content.archives.map((archive) => (
                <option key={archive.id} value={archive.id}>
                  {archive.title}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn--primary log-compose__submit"
            data-testid="log-submit"
            disabled={!text.trim()}
            onClick={submit}
          >
            记录到思想日志
          </button>
          <p className="small muted log-compose__hint">
            记录会同时出现在日志时间线与调查墙上；系统不会替你把想法变成结论。
          </p>
        </section>

        <Collapsible title="未解决问题" count={unresolved.length}>
          {unresolved.length === 0 ? (
            <p className="muted small">目前没有被标记为「未解决」的问题。</p>
          ) : (
            <ul className="question-list">
              {unresolved.map((note) => {
                const archive = note.archiveId ? archiveById(note.archiveId) : undefined;
                return (
                  <li className="question-item" key={note.id} data-testid={`log-question-${note.id}`}>
                    <p className="question-item__text">{note.text}</p>
                    <div className="question-item__meta small muted">
                      {formatTime(note.createdAt)}
                      {archive ? ` · 关联《${archive.title}》` : ''}
                    </div>
                    <label className="resolve-toggle">
                      <input
                        type="checkbox"
                        checked={Boolean(note.resolved)}
                        onChange={(event) => updateNote(note.id, { resolved: event.target.checked })}
                      />
                      标记已解决
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Collapsible>
      </aside>

      <section className="log-main scroll">
        <Collapsible title="思想日志时间线" count={log.length} defaultOpen>
          <div className="log-filters" role="group" aria-label="按类型筛选">
            <button
              type="button"
              className={`chip chip--filter${filter === 'all' ? ' is-active' : ''}`}
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
            >
              全部 {log.length}
            </button>
            {LOG_KINDS.map((logKind) => {
              const count = log.filter((entry) => entry.kind === logKind).length;
              if (count === 0) return null;
              return (
                <button
                  key={logKind}
                  type="button"
                  className={`chip chip--filter${filter === logKind ? ' is-active' : ''}`}
                  aria-pressed={filter === logKind}
                  onClick={() => setFilter(logKind)}
                >
                  {THOUGHT_LOG_LABELS[logKind]} {count}
                </button>
              );
            })}
          </div>

          {entries.length === 0 ? (
            <EmptyState
              title={log.length === 0 ? '还没有写下任何东西' : '这一类还没有记录'}
              hint={
                log.length === 0
                  ? '在左侧写下一条笔记或问题；当你在调查墙上建立或修正假设时，系统也会自动记在这里。'
                  : '换一个类型筛选，或继续调查以产生新的记录。'
              }
            />
          ) : (
            <ol className="log-timeline">
              {entries.map((entry) => (
                <li className="log-entry" key={entry.id} data-testid="log-entry">
                  <span className={`log-entry__kind log-kind--${entry.kind}`}>
                    {THOUGHT_LOG_LABELS[entry.kind]}
                  </span>
                  <time className="log-entry__time small muted">{formatTime(entry.createdAt)}</time>
                  <p className="log-entry__text">{entry.text}</p>
                  {entry.refs && entry.refs.length > 0 && (
                    <div className="log-entry__refs">
                      {entry.refs.map((refId) => {
                        const label = refLabel(refId, hypotheses, notes);
                        if (!label) return null;
                        return (
                          <span className="chip chip--static small" key={refId}>
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn btn--ghost btn--small log-entry__delete"
                    aria-label="删除这条记录"
                    title="删除这条记录"
                    onClick={() => deleteLogEntry(entry.id)}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ol>
          )}
        </Collapsible>

        <Collapsible title="假设历史" count={hypothesesList.length} defaultOpen>
          {hypothesesList.length === 0 ? (
            <EmptyState
              title="还没有提出假设"
              hint="在调查墙上把证据摆开，然后建立第一个假设；它的每一次修正都会留在这里。"
            />
          ) : (
            <div className="hypothesis-history">
              {hypothesesList.map((hypothesis) => {
                const expanded = expandedHypothesis === hypothesis.id;
                return (
                  <article
                    className={`hyp-card${expanded ? ' is-open' : ''}`}
                    key={hypothesis.id}
                  >
                    <button
                      type="button"
                      className="hyp-card__head"
                      aria-expanded={expanded}
                      data-testid={`log-hypothesis-${hypothesis.id}`}
                      onClick={() =>
                        setExpandedHypothesis(expanded ? null : hypothesis.id)
                      }
                    >
                      <span className="hyp-card__title">{hypothesis.title}</span>
                      <span className={`hyp-status hyp-status--${hypothesis.status}`}>
                        {HYPOTHESIS_STATUS_LABELS[hypothesis.status]}
                      </span>
                      <span className="chip chip--static">
                        {hypothesis.revisions.length} 次修正
                      </span>
                    </button>
                    <p className="hyp-card__statement">{hypothesis.statement}</p>
                    <div className="hyp-card__meta small muted">
                      建立于 {formatTime(hypothesis.createdAt)} · 最近更新{' '}
                      {formatTime(hypothesis.updatedAt)}
                    </div>
                    {expanded &&
                      (hypothesis.revisions.length === 0 ? (
                        <p className="muted small hyp-card__empty">
                          这个假设还没有被修正过。修正历史会记录「从哪里改到哪里」以及修改的理由。
                        </p>
                      ) : (
                        <ol className="revision-list">
                          {hypothesis.revisions.map((revision, index) => (
                            <li className="revision-list__item" key={`${hypothesis.id}-rev-${index}`}>
                              <div className="revision-list__time small muted">
                                {formatTime(revision.at)}
                              </div>
                              <div className="revision-list__body">
                                <p className="revision-list__from">{revision.from}</p>
                                <p className="revision-list__reason small">
                                  ↓ 修正理由：{revision.reason}
                                </p>
                                <p className="revision-list__to">{revision.to}</p>
                              </div>
                            </li>
                          ))}
                        </ol>
                      ))}
                  </article>
                );
              })}
              <div className="notice">
                关系线、支持与反驳的记录在「调查墙」中维护；这里保留假设的文字修订史。
              </div>
            </div>
          )}
        </Collapsible>
      </section>
    </div>
  );
}

export default ThoughtLog;
