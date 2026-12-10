/**
 * 右侧假设面板（设计文档 §6.3）。
 *
 * 允许多个假设同时存在：每个假设可以编辑、修正（保留历史）、放弃 / 恢复，
 * 并查看它连到了哪些证据。假设节点本身不可删除，删除语义由「放弃」承担。
 */
import { useEffect, useState } from 'react';
import type { Hypothesis } from '../../types';
import { HYPOTHESIS_STATUS_LABELS } from '../../lib/labels';
import { hypothesisTally, itemsArray } from '../../lib/selectors';
import { useGameStore } from '../../store/gameStore';
import { Collapsible, EmptyState, RelationBadge } from '../ui/atoms';
import {
  cx,
  describeHypothesisEvidence,
  formatTimestamp,
  truncate,
  type BoardState,
} from './boardModel';

const STATUS_ORDER: Hypothesis['status'][] = ['active', 'revised', 'abandoned'];

export interface HypothesisPanelProps {
  state: BoardState;
  /** 当前选中（画布或面板）的假设 id */
  selectedHypothesisId: string | null;
  onCreate: () => void;
  /** 点击关联证据：选中并定位到墙上对应卡片 */
  onFocusItem: (itemId: string) => void;
}

export function HypothesisPanel({
  state,
  selectedHypothesisId,
  onCreate,
  onFocusItem,
}: HypothesisPanelProps) {
  const hypotheses = Object.values(state.hypotheses).sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <section className="board-panel board-panel--hypotheses" data-testid="hypothesis-panel">
      <div className="board-panel__head">
        <h3 className="board-panel__title">假设</h3>
        <span className="chip chip--static">{hypotheses.length}</span>
        <button type="button" className="btn btn--small btn--primary" onClick={onCreate}>
          新建假设
        </button>
      </div>

      <p className="small muted board-panel__hint">
        多个假设可以同时存在。系统不会替你生成唯一结论；改过的假设会保留修订历史。
      </p>

      {hypotheses.length === 0 ? (
        <EmptyState
          title="还没有任何假设"
          hint="先提出一个可以被证据检验的说法，再把支持或反驳它的证据连上来。"
        />
      ) : (
        <ul className="hypothesis-list">
          {hypotheses.map((hypothesis) => (
            <li key={hypothesis.id}>
              <HypothesisCard
                state={state}
                hypothesis={hypothesis}
                tally={hypothesisTally(state, hypothesis.id)}
                selected={selectedHypothesisId === hypothesis.id}
                onFocusItem={onFocusItem}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type EditMode = 'view' | 'edit' | 'revise';

function HypothesisCard({
  state,
  hypothesis,
  tally,
  selected,
  onFocusItem,
}: {
  state: BoardState;
  hypothesis: Hypothesis;
  tally: { supports: number; refutes: number; total: number };
  selected: boolean;
  onFocusItem: (itemId: string) => void;
}) {
  const updateHypothesis = useGameStore((s) => s.updateHypothesis);
  const reviseHypothesis = useGameStore((s) => s.reviseHypothesis);
  const setHypothesisStatus = useGameStore((s) => s.setHypothesisStatus);

  const links = describeHypothesisEvidence(state, hypothesis.id);

  const [open, setOpen] = useState(selected);
  const [mode, setMode] = useState<EditMode>('view');
  const [draftTitle, setDraftTitle] = useState(hypothesis.title);
  const [draftStatement, setDraftStatement] = useState(hypothesis.statement);
  const [nextStatement, setNextStatement] = useState(hypothesis.statement);
  const [revisionReason, setRevisionReason] = useState('');

  useEffect(() => {
    setDraftTitle(hypothesis.title);
    setDraftStatement(hypothesis.statement);
  }, [hypothesis.title, hypothesis.statement]);

  useEffect(() => {
    if (selected) setOpen(true);
  }, [selected]);

  const startEdit = () => {
    setDraftTitle(hypothesis.title);
    setDraftStatement(hypothesis.statement);
    setMode('edit');
    setOpen(true);
  };

  const startRevise = () => {
    setNextStatement(hypothesis.statement);
    setRevisionReason('');
    setMode('revise');
    setOpen(true);
  };

  const saveEdit = () => {
    updateHypothesis(hypothesis.id, {
      title: draftTitle.trim() || '未命名假设',
      statement: draftStatement.trim(),
    });
    setMode('view');
  };

  const submitRevision = () => {
    const next = nextStatement.trim();
    const reason = revisionReason.trim();
    if (!next || !reason) return;
    reviseHypothesis(hypothesis.id, next, reason);
    setMode('view');
  };

  // 这个假设的卡片是否还在墙上（决定「定位」是否可用）
  const onBoard = itemsArray(state.items).some(
    (item) => item.kind === 'hypothesis' && (item.refId ?? item.id) === hypothesis.id,
  );

  return (
    <article
      className={cx('hypothesis-card', selected && 'is-selected', `hypothesis-card--${hypothesis.status}`)}
      data-testid={`hypothesis-item-${hypothesis.id}`}
    >
      <div className="hypothesis-card__head">
        <button
          type="button"
          className="hypothesis-card__toggle"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          title={open ? '收起' : '展开'}
        >
          {open ? '▾' : '▸'}
        </button>
        <div className="hypothesis-card__heading">
          <h4 className="hypothesis-card__title">{hypothesis.title}</h4>
          <div className="hypothesis-card__meta">
            <span className={cx('hypothesis-status', `hypothesis-status--${hypothesis.status}`)}>
              {HYPOTHESIS_STATUS_LABELS[hypothesis.status]}
            </span>
            <span className="tally tally--supports">支持 {tally.supports}</span>
            <span className="tally tally--refutes">反驳 {tally.refutes}</span>
            <span className="tally">关系 {tally.total}</span>
          </div>
        </div>
        {onBoard && (
          <button
            type="button"
            className="btn btn--ghost btn--small"
            title="在画布上选中这个假设"
            onClick={() => onFocusItem(hypothesis.id)}
          >
            定位
          </button>
        )}
      </div>

      <p className="hypothesis-card__statement small">
        {truncate(hypothesis.statement || '（还没有写下假设内容）', 120)}
      </p>

      {open && (
        <div className="hypothesis-card__body">
          <div className="status-switch" role="group" aria-label={`「${hypothesis.title}」的状态`}>
            {STATUS_ORDER.map((status) => (
              <button
                key={status}
                type="button"
                className={cx('status-switch__btn', hypothesis.status === status && 'is-active')}
                aria-pressed={hypothesis.status === status}
                onClick={() => setHypothesisStatus(hypothesis.id, status)}
              >
                {HYPOTHESIS_STATUS_LABELS[status]}
              </button>
            ))}
          </div>

          {mode === 'view' && (
            <>
              <div className="hypothesis-card__actions">
                <button type="button" className="btn btn--small" onClick={startEdit}>
                  编辑
                </button>
                <button type="button" className="btn btn--small" onClick={startRevise}>
                  修正假设
                </button>
                {hypothesis.status === 'abandoned' ? (
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => setHypothesisStatus(hypothesis.id, 'active')}
                  >
                    恢复考察
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn--small btn--danger"
                    onClick={() => setHypothesisStatus(hypothesis.id, 'abandoned')}
                  >
                    放弃假设
                  </button>
                )}
              </div>

              <div className="hypothesis-card__connections">
                <span className="section-title">
                  证据连接 <span className="chip chip--static">{links.length}</span>
                </span>
                {links.length === 0 ? (
                  <p className="small muted">
                    还没有连接任何证据。从证据卡片右侧的圆点拉一条线到假设卡片，再选择「支持」或「反驳」。
                  </p>
                ) : (
                  <ul className="hypothesis-links">
                    {links.map((link) => (
                      <li key={link.edgeId}>
                        <button
                          type="button"
                          className="hypothesis-link"
                          title={`${link.direction === 'out' ? '假设 → 证据' : '证据 → 假设'}：${link.evidenceLabel}（${link.archiveTitle}）`}
                          onClick={() => onFocusItem(link.evidenceId)}
                        >
                          <RelationBadge relation={link.relation} />
                          <span className="hypothesis-link__label">{truncate(link.evidenceLabel, 26)}</span>
                          <span className="hypothesis-link__direction">
                            {link.direction === 'out' ? '假设→证据' : '证据→假设'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {hypothesis.revisions.length > 0 && (
                <Collapsible title="修订历史" count={hypothesis.revisions.length} defaultOpen={false}>
                  <ol className="revision-list">
                    {hypothesis.revisions.map((revision, index) => (
                      <li key={`${revision.at}-${index}`} className="revision-entry">
                        <div className="revision-entry__head">
                          <span>{formatTimestamp(revision.at)}</span>
                          <span className="muted">理由：{revision.reason || '未写明'}</span>
                        </div>
                        <div className="revision-entry__change">
                          <span className="revision-entry__from">{truncate(revision.from || '（空）', 48)}</span>
                          <span aria-hidden="true">→</span>
                          <span className="revision-entry__to">{truncate(revision.to, 48)}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Collapsible>
              )}

              <p className="small muted hypothesis-card__updated">
                最后更新：{formatTimestamp(hypothesis.updatedAt)}
              </p>
            </>
          )}

          {mode === 'edit' && (
            <div className="hypothesis-card__editor">
              <label className="field">
                <span>标题</span>
                <input
                  className="input"
                  aria-label="编辑假设标题"
                  value={draftTitle}
                  onChange={(event) => setDraftTitle(event.target.value)}
                />
              </label>
              <label className="field">
                <span>内容</span>
                <textarea
                  className="textarea"
                  aria-label="编辑假设内容"
                  value={draftStatement}
                  onChange={(event) => setDraftStatement(event.target.value)}
                />
              </label>
              <div className="hypothesis-card__actions">
                <button type="button" className="btn btn--small btn--primary" onClick={saveEdit}>
                  保存修改
                </button>
                <button type="button" className="btn btn--small" onClick={() => setMode('view')}>
                  取消
                </button>
              </div>
            </div>
          )}

          {mode === 'revise' && (
            <div className="hypothesis-card__editor">
              <p className="notice small">
                修正不是覆盖：旧表述与修正理由会被保留在修订历史里，这是认识过程的一部分（§7.3）。
              </p>
              <label className="field">
                <span>当前表述</span>
                <span className="small muted hypothesis-card__current">
                  {hypothesis.statement || '（空）'}
                </span>
              </label>
              <label className="field">
                <span>新表述</span>
                <textarea
                  className="textarea"
                  aria-label="假设新表述"
                  value={nextStatement}
                  onChange={(event) => setNextStatement(event.target.value)}
                />
              </label>
              <label className="field">
                <span>修正理由</span>
                <input
                  className="input"
                  aria-label="修正理由"
                  placeholder="哪条证据改变了你的想法？"
                  value={revisionReason}
                  onChange={(event) => setRevisionReason(event.target.value)}
                />
              </label>
              <div className="hypothesis-card__actions">
                <button
                  type="button"
                  className="btn btn--small btn--primary"
                  disabled={!nextStatement.trim() || !revisionReason.trim()}
                  onClick={submitRevision}
                >
                  提交修正
                </button>
                <button type="button" className="btn btn--small" onClick={() => setMode('view')}>
                  取消
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
