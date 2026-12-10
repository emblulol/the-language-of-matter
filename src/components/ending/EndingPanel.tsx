/**
 * 结案面板（「认识网络」）—— 对应设计文档 §8.4 与 §10.1 的结案视图。
 *
 * 它不给出「标准答案」，只把三样东西并置：
 * 1. 六个结构性完成条件（来自 lib/completion，不改措辞、不检查玩家的说法）；
 * 2. 玩家自己写下的第一印象、假设、发现的反驳关系与未解决问题；
 * 3. 全部达成时的结案感言（chapter.closingNote）。
 */
import { useState } from 'react';
import type {
  BoardEdge,
  CompletionCriterionId,
  CompletionReport,
  Hypothesis,
  PlayerNote,
} from '../../types';
import { archiveById, content, evidenceById } from '../../data';
import { HYPOTHESIS_STATUS_LABELS } from '../../lib/labels';
import { hypothesisList, hypothesisTally } from '../../lib/selectors';
import { useGameStore } from '../../store/gameStore';
import { Meter, Modal, RelationBadge } from '../ui/atoms';
import './ending.css';

export interface EndingPanelProps {
  report: CompletionReport;
  onClose: () => void;
}

/** 每个未达成条件都要给一条「接下来做什么」，而不是只说不合格。 */
const GUIDANCE: Record<CompletionCriterionId, string> = {
  contributions:
    '去档案室，分别从舍勒、普利斯特里、拉瓦锡的档案里各提取至少一条证据 —— 先分清谁做了什么。',
  'oxygen-process':
    '把一条「制备」证据和一条「识别」证据同时钉到调查墙上，再用关系线把它们连接起来。',
  phlogiston:
    '在调查墙上建立一个关于燃素说的假设（哪怕只是复述它的主张），再把一条燃素说相关证据连到它上面。',
  difficulties:
    '在墙上添加一条「反驳」关系，指向某条燃素说证据，或指向你自己的假设。',
  'lavoisier-evidence':
    '让同一个假设至少连接两条「定量测量」证据，例如密闭容器质量不变与煅灰增重。',
  'fact-vs-interpretation':
    '在同一个假设上同时连接一条「理论」证据和一条「观察」证据：谁的解释，与谁看到了什么。',
};

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad2(date.getHours())}:${pad2(
    date.getMinutes(),
  )}`;
}

function truncate(text: string, length = 18): string {
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

/** 把调查墙上的端点 id 翻译成可读名称（端点可能是证据 / 假设 / 笔记 / 档案）。 */
function endpointLabel(
  id: string,
  hypotheses: Record<string, Hypothesis>,
  notes: Record<string, PlayerNote>,
): string {
  if (id.startsWith('archive:')) {
    const archive = archiveById(id.slice('archive:'.length));
    return archive ? `档案《${archive.title}》` : id;
  }
  const hypothesis = hypotheses[id];
  if (hypothesis) return `假设「${hypothesis.title}」`;
  const note = notes[id];
  if (note) return `笔记「${truncate(note.text)}」`;
  const evidence = evidenceById(id);
  if (evidence) return evidence.label;
  const archive = archiveById(id);
  if (archive) return `档案《${archive.title}》`;
  return id;
}

export function EndingPanel({ report, onClose }: EndingPanelProps) {
  const hypotheses = useGameStore((state) => state.hypotheses);
  const notes = useGameStore((state) => state.notes);
  const edges = useGameStore((state) => state.edges);
  const initialImpression = useGameStore((state) => state.initialImpression);
  const resetGame = useGameStore((state) => state.resetGame);

  const [confirmingReset, setConfirmingReset] = useState(false);

  const hypothesesList = hypothesisList(hypotheses);
  const refuteEdges: BoardEdge[] = Object.values(edges).filter(
    (edge) => edge.relation === 'refutes',
  );
  const unresolved = Object.values(notes)
    .filter((note) => note.kind === 'question' && !note.resolved)
    .sort((a, b) => b.createdAt - a.createdAt);
  const percent = report.total === 0 ? 0 : Math.round((report.metCount / report.total) * 100);

  return (
    <Modal
      title="认识网络"
      subtitle="第一章完成条件与你自己建立起来的认识"
      label="认识网络"
      wide
      onClose={onClose}
      footer={
        <>
          {confirmingReset ? (
            <span className="ending-reset">
              <span className="small muted">确定清空全部阅读、证据、假设与日志吗？</span>
              <button
                type="button"
                className="btn btn--danger btn--small"
                onClick={() => {
                  resetGame();
                  onClose();
                }}
              >
                确定清空
              </button>
              <button
                type="button"
                className="btn btn--small"
                onClick={() => setConfirmingReset(false)}
              >
                取消
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="btn btn--danger btn--small"
              onClick={() => setConfirmingReset(true)}
            >
              清空存档
            </button>
          )}
          <button type="button" className="btn btn--primary" onClick={onClose}>
            返回调查
          </button>
        </>
      }
    >
      <div className="ending" data-testid="ending-panel">
          <header className="ending__progress">
            <div className="ending__progress-head">
              <span className="ending__progress-label">
                <strong>{report.metCount}</strong> / {report.total} 个条件已达成
              </span>
              <span className="muted small">{percent}%</span>
            </div>
            <Meter value={report.metCount} total={report.total} />
          </header>

          {report.completed ? (
            <section className="ending__complete" data-testid="ending-complete">
              <h3 className="ending__complete-title">认识网络已建立</h3>
              <p className="ending__complete-note">{content.chapter.closingNote}</p>
              <p className="small muted">
                这一章没有标准答案。上面六个条件检查的只是：你是否把证据、解释与实验事实
                放进了正确的关系里。
              </p>
            </section>
          ) : (
            <p className="notice notice--warn ending__incomplete">
              还没有全部达成。下面每一条未达成的条件都附了一句「接下来可以做什么」——
              不必按顺序完成，它们只是六个观察你认识网络的角度。
            </p>
          )}

          <section className="ending__section">
            <div className="section-title">六个完成条件</div>
            <ol className="criterion-list">
              {report.criteria.map((criterion) => (
                <li
                  className={`criterion${criterion.met ? ' is-met' : ''}`}
                  key={criterion.id}
                  data-testid={`criterion-${criterion.id}`}
                >
                  <div className="criterion__head">
                    <span className="criterion__mark" aria-hidden="true">
                      {criterion.met ? '✓' : '○'}
                    </span>
                    <h4 className="criterion__title">{criterion.title}</h4>
                    <span
                      className={`criterion__state${criterion.met ? ' is-met' : ''}`}
                    >
                      {criterion.met ? '已达成' : '未达成'}
                    </span>
                  </div>
                  <p className="criterion__detail small">{criterion.detail}</p>
                  <p className="criterion__progress small muted">{criterion.progress}</p>
                  {!criterion.met && (
                    <p className="criterion__guide small">
                      <span aria-hidden="true">→ </span>
                      {GUIDANCE[criterion.id]}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>

          <section className="ending__section">
            <div className="section-title">你自己写下的第一印象</div>
            {initialImpression.trim() ? (
              <blockquote className="ending__impression">{initialImpression.trim()}</blockquote>
            ) : (
              <p className="muted small">
                你还没有写下第一印象。它本来只是你进入这段历史之前的猜测，不写也不影响结案。
              </p>
            )}
          </section>

          <section className="ending__section">
            <div className="section-title">
              你的假设 <span className="chip chip--static">{hypothesesList.length}</span>
            </div>
            {hypothesesList.length === 0 ? (
              <p className="muted small">
                你还没有建立假设。这没关系 —— 但认识网络通常是通过提出并修正假设形成的。
              </p>
            ) : (
              <ul className="ending-hypotheses">
                {hypothesesList.map((hypothesis) => {
                  const tally = hypothesisTally({ edges }, hypothesis.id);
                  return (
                    <li className="ending-hypothesis" key={hypothesis.id}>
                      <div className="ending-hypothesis__head">
                        <strong className="ending-hypothesis__title">{hypothesis.title}</strong>
                        <span className={`hyp-status hyp-status--${hypothesis.status}`}>
                          {HYPOTHESIS_STATUS_LABELS[hypothesis.status]}
                        </span>
                        <span className="chip chip--static">{hypothesis.revisions.length} 次修正</span>
                      </div>
                      <p className="ending-hypothesis__statement">{hypothesis.statement}</p>
                      <div className="ending-hypothesis__tally small">
                        <span className="tally tally--supports">支持 {tally.supports}</span>
                        <span className="tally tally--refutes">反驳 {tally.refutes}</span>
                        <span className="muted">
                          {hypothesis.revisions.length > 0
                            ? `最近一次修正于 ${formatTime(hypothesis.updatedAt)}`
                            : `建立于 ${formatTime(hypothesis.createdAt)}`}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="ending__section">
            <div className="section-title">
              你发现的反驳关系 <span className="chip chip--static">{refuteEdges.length}</span>
            </div>
            {refuteEdges.length === 0 ? (
              <p className="muted small">
                你还没有在调查墙上标出任何「反驳」。燃素说的困难，往往正是从这里开始变得无法回避。
              </p>
            ) : (
              <ul className="ending-refutes">
                {refuteEdges.map((edge) => (
                  <li className="ending-refute" key={edge.id}>
                    <RelationBadge relation={edge.relation} showDescription />
                    <span className="ending-refute__pair">
                      <span>{endpointLabel(edge.source, hypotheses, notes)}</span>
                      <span className="ending-refute__arrow" aria-hidden="true">
                        →
                      </span>
                      <span>{endpointLabel(edge.target, hypotheses, notes)}</span>
                    </span>
                    {edge.note && <span className="small muted">{edge.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ending__section">
            <div className="section-title">
              仍未解决的问题 <span className="chip chip--static">{unresolved.length}</span>
            </div>
            {unresolved.length === 0 ? (
              <p className="muted small">你没有留下标记为「未解决」的问题。</p>
            ) : (
              <ul className="ending-questions">
                {unresolved.map((note) => (
                  <li key={note.id}>
                    <p>{note.text}</p>
                    <span className="small muted">
                      {formatTime(note.createdAt)}
                      {note.archiveId && archiveById(note.archiveId)
                        ? ` · 关联《${archiveById(note.archiveId)!.title}》`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <footer className="ending__footer small muted">
            <span>所有记录都保存在本机浏览器中；清空存档会删除全部阅读、证据、假设与日志。</span>
            <span>本章共有 {content.archives.length} 份档案 · {content.evidence.length} 条证据。</span>
          </footer>
        </div>
      </Modal>
  );
}

export default EndingPanel;
