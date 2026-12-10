/** 占位实现 —— 由开场负责人替换为完整实现。 */
export interface OnboardingProps {
  onDone: () => void;
}

export function Onboarding({ onDone }: OnboardingProps) {
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal__header">
          <h2 className="modal__title">开场（正在构建）</h2>
        </div>
        <div className="modal__footer">
          <button type="button" className="btn btn--primary" onClick={onDone}>
            开始
          </button>
        </div>
      </div>
    </div>
  );
}
export default Onboarding;
