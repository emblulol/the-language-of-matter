/**
 * 共享 UI 原子组件 —— 由 Lead 维护。
 * 各工作区（档案室 / 调查墙 / 索引 / 日志）复用这些组件以保证一致外观。
 */
import type { EvidenceKind, Person, RelationKind } from '../../types';
import { personById } from '../../data';
import { EVIDENCE_KIND_DESCRIPTIONS, EVIDENCE_KIND_LABELS, RELATION_MAP } from '../../lib/labels';
import { useState, type ReactNode } from 'react';
import './atoms.css';

export function KindBadge({
  kind,
  showDescription = false,
}: {
  kind: EvidenceKind;
  showDescription?: boolean;
}) {
  return (
    <span
      className={`kind-badge kind--${kind}`}
      title={EVIDENCE_KIND_DESCRIPTIONS[kind]}
      data-kind={kind}
    >
      {EVIDENCE_KIND_LABELS[kind]}
      {showDescription && <span className="kind-badge__desc">{EVIDENCE_KIND_DESCRIPTIONS[kind]}</span>}
    </span>
  );
}

export function PersonChip({ person, personId }: { person?: Person; personId?: string }) {
  const resolved = person ?? (personId ? personById(personId) : undefined);
  if (!resolved) return null;
  return (
    <span className="person-chip" title={`${resolved.name}（${resolved.nameOriginal}）`}>
      <span className="person-chip__monogram" style={{ background: resolved.color }}>
        {resolved.monogram}
      </span>
      <span className="person-chip__name">{resolved.name}</span>
    </span>
  );
}

export function RelationBadge({
  relation,
  showDescription = false,
}: {
  relation: RelationKind;
  showDescription?: boolean;
}) {
  const meta = RELATION_MAP[relation];
  return (
    <span
      className="relation-badge"
      style={{ color: meta.color, borderColor: meta.color }}
      title={meta.description}
      data-relation={relation}
    >
      <span className="relation-badge__dot" style={{ background: meta.color }} />
      {meta.label}
      {showDescription && <span className="relation-badge__desc">{meta.description}</span>}
    </span>
  );
}

export interface ModalProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  wide?: boolean;
  label?: string;
}

export function Modal({ title, subtitle, children, footer, onClose, wide, label }: ModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={label ?? title}
      onClick={onClose}
    >
      <div
        className="modal"
        style={wide ? { width: 'min(1040px, 100%)' } : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal__header">
          <div>
            <h2 className="modal__title">{title}</h2>
            {subtitle && <p className="modal__subtitle muted small">{subtitle}</p>}
          </div>
          <button type="button" className="btn btn--ghost btn--small" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="modal__body scroll">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="empty-state">
      <strong style={{ fontFamily: 'var(--font-serif)' }}>{title}</strong>
      {hint && <span className="small">{hint}</span>}
    </div>
  );
}

export function Meter({ value, total }: { value: number; total: number }) {
  const percent = total === 0 ? 0 : Math.round((value / total) * 100);
  return (
    <div className="meter" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={total}>
      <div className="meter__fill" style={{ width: `${percent}%` }} />
    </div>
  );
}

/** 可折叠区块，用于长面板 */
export function Collapsible({
  title,
  defaultOpen = true,
  children,
  count,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
  count?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="collapsible">
      <button type="button" className="collapsible__head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          {open ? '▾' : '▸'} {title}
        </span>
        {typeof count === 'number' && <span className="chip chip--static">{count}</span>}
      </button>
      {open && <div className="collapsible__body">{children}</div>}
    </section>
  );
}
