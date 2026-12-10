import { content } from '../../data';
import { RELATIONS, EVIDENCE_KIND_DESCRIPTIONS, AUTHENTICITY_HINTS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';
import { useState } from 'react';

export interface HelpDialogProps {
  onClose: () => void;
}

/** 使用说明。也承担设计文档 §11.3 的「三层文本」透明声明。 */
export function HelpDialog({ onClose }: HelpDialogProps) {
  const resetGame = useGameStore((s) => s.resetGame);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="帮助与说明" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal__header">
          <h2 className="modal__title">如何调查</h2>
          <button type="button" className="btn btn--ghost btn--small" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="modal__body scroll">
          <h3>三个工作区</h3>
          <p>
            <strong>档案室</strong>：阅读史料。每份档案下方有可提取的证据，提取后会进入你的证据袋；再点一次即可把它钉到调查墙上。
            <br />
            <strong>调查墙</strong>：自由摆放证据，用八种关系把它们连起来。你可以随时建立自己的假设，并把支持或反驳它的证据连上去。
            <br />
            <strong>思想日志</strong>：系统会自动记录你提出的假设与修正；你也可以手动写笔记和问题。
          </p>

          <h3>证据的六种认识活动</h3>
          <p className="muted small">
            游戏严格区分这些活动，因为把它们混为一谈正是历史上最大的错误来源。
          </p>
          <ul>
            {Object.entries(EVIDENCE_KIND_DESCRIPTIONS).map(([kind, description]) => (
              <li key={kind}>
                <strong>{kindLabel(kind)}</strong>：{description}
              </li>
            ))}
          </ul>

          <h3>八种关系</h3>
          <p className="muted small">
            关系本身也是你的判断。连接一条线时，你是在主张这两种材料之间存在某种逻辑联系。
          </p>
          <ul>
            {RELATIONS.map((relation) => (
              <li key={relation.kind}>
                <strong style={{ color: relation.color }}>{relation.label}</strong>：{relation.description}
              </li>
            ))}
          </ul>

          <h3>关于文本的诚实声明</h3>
          <ul>
            {Object.entries(AUTHENTICITY_HINTS).map(([key, hint]) => (
              <li key={key}>
                <strong>{authLabel(key)}</strong>：{hint}
              </li>
            ))}
          </ul>
          <p className="muted small">
            本作不把游戏原创文字伪装成历史人物的真实言论。凡是我们改写或解释的地方，都会标注。
          </p>

          <h3>这一章怎样才算「完成」？</h3>
          <p>
            没有标准答案，也不要求你复述历史结论。右上角的「认识网络」会在你真正建立起六种结构性认识后满格：
            区分三位研究者的贡献、连接制备与识别、把假设与燃素说证据相连、建立反驳关系、让同一假设获得两条定量证据、
            并在同一假设上同时连接观察与解释。
          </p>

          <hr className="divider" />
          <p className="muted small">
            存档自动保存在本机浏览器中。共 {content.archives.length} 份档案，{content.evidence.length} 条可提取证据。
          </p>
          {!confirming ? (
            <button type="button" className="btn btn--small btn--danger" onClick={() => setConfirming(true)}>
              清空存档并重新开始
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="muted small">确定要清空所有阅读、证据、假设与日志吗？</span>
              <button
                type="button"
                className="btn btn--small btn--danger"
                onClick={() => {
                  resetGame();
                  setConfirming(false);
                  onClose();
                }}
              >
                确定清空
              </button>
              <button type="button" className="btn btn--small" onClick={() => setConfirming(false)}>
                取消
              </button>
            </div>
          )}
        </div>
        <div className="modal__footer">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            继续调查
          </button>
        </div>
      </div>
    </div>
  );
}

function kindLabel(kind: string): string {
  const labels: Record<string, string> = {
    observation: '观察',
    preparation: '制备',
    identification: '识别',
    theory: '理论',
    quantity: '定量测量',
    community: '共同体认知',
  };
  return labels[kind] ?? kind;
}

function authLabel(key: string): string {
  const labels: Record<string, string> = {
    verbatim: '原文照录',
    paraphrase: '编者意译',
    editorial: '游戏原创',
  };
  return labels[key] ?? key;
}

export default HelpDialog;
