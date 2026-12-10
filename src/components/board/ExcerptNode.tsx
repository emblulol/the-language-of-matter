/**
 * 摘录卡片（React Flow 自定义节点）。
 *
 * 玩家从文献里亲手选中一段文字后，把它拖到调查墙上，就会得到这张纸片。
 * 它必须始终保留来源追溯能力（设计文档 §4.3、§11.1）：
 *   - 卡片上直接写出引文、来源档案与段落位置；
 *   - 「回到原文」把 archiveId / quote / block 交给阅读器定位；
 *   - 「从墙上移除」只撤下卡片，摘录本身仍留在线索板里（store.removeItem）。
 *
 * 左右两侧的 Handle 让摘录可以和另外八种关系一样参与连线；
 * 选中与拖拽移动沿用 InvestigationBoard 现有的 React Flow 机制。
 */
import { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { EXCERPT_STATUS_HINTS, EXCERPT_STATUS_LABELS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';
import { cx, truncate, type ExcerptFlowNode } from './boardModel';

export function ExcerptNode({ id, data, selected }: NodeProps<ExcerptFlowNode>) {
  const requestTrace = useGameStore((s) => s.requestTrace);
  const removeItem = useGameStore((s) => s.removeItem);
  const { excerpt, sourceTitle, anchorLabel, relationCount } = data;
  const [expanded, setExpanded] = useState(false);

  const statusLabel = EXCERPT_STATUS_LABELS[excerpt.status];
  const statusHint = EXCERPT_STATUS_HINTS[excerpt.status];

  return (
    <div
      className={cx(
        'board-node',
        'board-node--excerpt',
        `board-node--excerpt-${excerpt.status}`,
        selected && 'is-selected',
        expanded && 'is-expanded',
      )}
      data-testid={`excerpt-node-${id}`}
      data-status={excerpt.status}
      data-expanded={expanded ? 'true' : 'false'}
      title="双击引文可展开全文；拖动卡片可移动位置"
    >
      <Handle type="target" position={Position.Left} className="board-node__handle" />

      <div className="board-node__top">
        <span className="board-node__kicker board-node__kicker--excerpt">摘录</span>
        <span
          className={cx('excerpt-status', `excerpt-status--${excerpt.status}`)}
          title={statusHint}
          data-testid={`excerpt-status-${id}`}
        >
          {statusLabel}
        </span>
        <div className="board-node__actions nodrag nopan">
          <button
            type="button"
            className="board-node__action board-node__action--danger"
            title="从墙上移除（摘录仍保留在线索板）"
            aria-label="从墙上移除"
            onClick={(event) => {
              event.stopPropagation();
              removeItem(id);
            }}
          >
            ✕
          </button>
        </div>
      </div>

      <blockquote
        className={cx('board-node__excerpt-quote', expanded && 'is-expanded')}
        title={excerpt.context ? `上下文：${truncate(excerpt.context, 80)}` : '双击展开全文'}
        onDoubleClick={(event) => {
          // 本地展开全文，不触发画布上的「对象全文」弹层。
          event.stopPropagation();
          setExpanded((open) => !open);
        }}
      >
        「{excerpt.quote}」
      </blockquote>

      <div className="board-node__meta">
        <span className="board-node__source" title={`来源：${sourceTitle}`}>
          {truncate(sourceTitle, 22)}
        </span>
        <span className="board-node__anchor" title="在原文中的段落位置">
          {anchorLabel}
        </span>
      </div>

      <p className={cx('board-node__excerpt-note', !excerpt.note && 'is-empty')}>
        {excerpt.note ? truncate(excerpt.note, 64) : '还没有备注'}
      </p>

      <div className="board-node__foot">
        <span className="board-node__foot-left">
          <button
            type="button"
            className="board-node__excerpt-action nodrag nopan"
            title="回到原文这个段落"
            onClick={(event) => {
              event.stopPropagation();
              requestTrace(excerpt.archiveId, excerpt.quote, excerpt.anchor.block);
            }}
          >
            回到原文
          </button>
          <button
            type="button"
            className="board-node__excerpt-action nodrag nopan"
            aria-pressed={expanded}
            title={expanded ? '收起引文' : '展开引文全文'}
            onClick={(event) => {
              event.stopPropagation();
              setExpanded((open) => !open);
            }}
          >
            {expanded ? '收起' : '全文'}
          </button>
        </span>
        <span className="chip chip--static">{relationCount} 关系</span>
      </div>

      <Handle type="source" position={Position.Right} className="board-node__handle" />
    </div>
  );
}

export default ExcerptNode;
