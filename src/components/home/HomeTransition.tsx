/** 进入第一章时的过渡层（设计文档 §9.5：短暂加载 → 过渡动画 → 淡出）。 */
import { CHAPTER_PREVIEW } from '../../data/home';

export function HomeTransition() {
  return (
    <div className="home-transition" data-testid="home-transition" role="status" aria-live="polite">
      <div className="home-transition__inner">
        <p className="home-eyebrow">{CHAPTER_PREVIEW.number}</p>
        <p className="home-transition__title">{CHAPTER_PREVIEW.title}</p>
        <p className="home-transition__hint">正在打开档案 ……</p>
      </div>
    </div>
  );
}

export default HomeTransition;
