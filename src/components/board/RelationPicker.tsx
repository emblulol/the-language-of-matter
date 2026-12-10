/**
 * 关系选择器：先在画布上拉出一条连接，再选择这条连接的含义。
 *
 * 设计文档 §6.2 的八种关系都必须有中文名与含义说明；
 * 关系选择完成前不写入 store，取消则不产生任何连接。
 */
import { useEffect } from 'react';
import type { RelationKind } from '../../types';
import { RELATIONS } from '../../lib/labels';
import { Modal } from '../ui/atoms';
import { cx } from './boardModel';

export interface RelationOptionsProps {
  /** 当前值（边检查器里高亮现有关系；选择器里为空） */
  value?: RelationKind | null;
  onPick: (relation: RelationKind) => void;
  /** data-testid 前缀，例如 relation-option- */
  testIdPrefix: string;
  disabled?: boolean;
}

/** 八种关系的按钮网格，关系选择器与边检查器共用。 */
export function RelationOptions({ value, onPick, testIdPrefix, disabled }: RelationOptionsProps) {
  return (
    <div className="relation-options" role="group" aria-label="关系类型">
      {RELATIONS.map((relation) => (
        <button
          key={relation.kind}
          type="button"
          className={cx(
            'relation-option',
            value === relation.kind && 'is-active',
          )}
          data-testid={`${testIdPrefix}${relation.kind}`}
          aria-pressed={value === relation.kind}
          title={relation.description}
          disabled={disabled}
          onClick={() => onPick(relation.kind)}
        >
          <span
            className="relation-option__dot"
            style={{ background: relation.color }}
            aria-hidden="true"
          />
          <span className="relation-option__label">{relation.label}</span>
          <span className="relation-option__desc">{relation.description}</span>
        </button>
      ))}
    </div>
  );
}

export interface RelationPickerProps {
  sourceLabel: string;
  targetLabel: string;
  onPick: (relation: RelationKind) => void;
  onCancel: () => void;
  onSwap: () => void;
}

export function RelationPicker({
  sourceLabel,
  targetLabel,
  onPick,
  onCancel,
  onSwap,
}: RelationPickerProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <Modal
      title="选择关系"
      subtitle="先决定这两张卡片之间是什么关系，再写出你的推理。"
      label="选择关系"
      wide
      onClose={onCancel}
    >
      <div data-testid="relation-picker">
        <div className="relation-picker__direction">
          <span className="relation-picker__endpoint" title={sourceLabel}>
            {sourceLabel}
          </span>
          <span className="relation-picker__arrow" aria-hidden="true">
            ➜
          </span>
          <span className="relation-picker__endpoint" title={targetLabel}>
            {targetLabel}
          </span>
          <button type="button" className="btn btn--small btn--ghost" onClick={onSwap}>
            交换方向 ⇄
          </button>
        </div>

        <p className="notice small">
          历史人物的主张不等于历史事实，实验报告也不等于理论解释。用关系把「观察」「解释」「来源」区分开（§6.2、§7.1）。
        </p>

        <RelationOptions testIdPrefix="relation-option-" onPick={onPick} />

        <p className="small muted relation-picker__hint">
          按 ESC 或点击遮罩取消。同一对卡片之间只能有一条关系；已有关系时请直接点击那条线修改。
        </p>
      </div>
    </Modal>
  );
}
