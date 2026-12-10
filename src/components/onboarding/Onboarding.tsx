/**
 * 开场引导 —— 首次进入时的说明层。
 *
 * 承担三件事（设计文档 §11.3 与 §10.1）：
 * 1. 交代这一章的前提与视角；
 * 2. 诚实声明「原文照录 / 编者意译 / 游戏原创」三个文本层次；
 * 3. 说明三个工作区各自做什么，并请玩家先写下第一印象（可留空）。
 *
 * 所有写入都走 store（存档逻辑由 App 与 persist 中间件负责），不直接碰 localStorage。
 */
import { useState } from 'react';
import type { Authenticity } from '../../types';
import { content } from '../../data';
import { AUTHENTICITY_HINTS, AUTHENTICITY_LABELS } from '../../lib/labels';
import { useGameStore } from '../../store/gameStore';
import { Modal } from '../ui/atoms';
import './onboarding.css';

export interface OnboardingProps {
  onDone: () => void;
}

/** 设计文档 §11.3 的三种文本层次，顺序固定：先原文，再意译，最后游戏原创。 */
const TEXT_LAYERS: Authenticity[] = ['verbatim', 'paraphrase', 'editorial'];

const WORKSPACES: { name: string; hint: string }[] = [
  { name: '档案室', hint: '阅读史料，把值得追究的句子提取成一条证据。' },
  { name: '调查墙', hint: '把证据摆开，用关系线表达你的判断，并建立、修正自己的假设。' },
  { name: '思想日志', hint: '写下问题与笔记；系统会自动记下你每一次假设与修正。' },
];

export function Onboarding({ onDone }: OnboardingProps) {
  const setInitialImpression = useGameStore((state) => state.setInitialImpression);
  const [impression, setImpression] = useState('');

  const start = () => {
    setInitialImpression(impression.trim());
    onDone();
  };

  return (
    <Modal
      title={content.chapter.title}
      subtitle={content.chapter.subtitle}
      label="开场引导"
      wide
      onClose={start}
      footer={
        <button
          type="button"
          className="btn btn--primary"
          data-testid="onboarding-start"
          onClick={start}
        >
          开始调查
        </button>
      }
    >
      <div className="onboarding" data-testid="onboarding">
          <p className="onboarding__premise">{content.chapter.premise}</p>

          {content.chapter.intro.split('\n\n').map((paragraph, index) => (
            <p className="onboarding__intro" key={`intro-${index}`}>
              {paragraph}
            </p>
          ))}

          <section className="onboarding__section">
            <h3 className="onboarding__heading">关于文本：三个层次，必须分清</h3>
            <div className="onboarding__layers">
              {TEXT_LAYERS.map((layer) => (
                <article className={`onboarding-layer onboarding-layer--${layer}`} key={layer}>
                  <h4 className="onboarding-layer__title">{AUTHENTICITY_LABELS[layer]}</h4>
                  <p className="small">{AUTHENTICITY_HINTS[layer]}</p>
                </article>
              ))}
            </div>
            <p className="small muted onboarding__layer-note">
              游戏不会把原创文字伪装成历史人物的真实言论；每份档案都会标出它属于哪一层。
            </p>
          </section>

          <section className="onboarding__section">
            <h3 className="onboarding__heading">三个工作区</h3>
            <ul className="onboarding__workspaces">
              {WORKSPACES.map((workspace) => (
                <li key={workspace.name}>
                  <strong>{workspace.name}</strong>
                  <span>{workspace.hint}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="onboarding__section">
            <h3 className="onboarding__heading">你现在的第一印象</h3>
            <p className="small muted">
              可以留空。结案时这句话会被重新放到你面前，与你自己后来建立的认识对照 ——
              它不是为了评分，而是为了让你看见自己改变了什么。
            </p>
            <textarea
              className="textarea onboarding__impression"
              data-testid="initial-impression"
              placeholder="例如：燃烧的时候，好像有什么东西从物体里跑出去了……"
              value={impression}
              onChange={(event) => setImpression(event.target.value)}
            />
          </section>
      </div>
    </Modal>
  );
}

export default Onboarding;
