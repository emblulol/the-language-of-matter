/** 占位实现 —— 由结案面板负责人替换为完整实现。 */
import type { CompletionReport } from '../../types';

export interface EndingPanelProps {
  report: CompletionReport;
  onClose: () => void;
}

export function EndingPanel({ report, onClose }: EndingPanelProps) {
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal__header">
          <h2 className="modal__title">认识网络（正在构建）</h2>
        </div>
        <div className="modal__body">
          <p>
            {report.metCount}/{report.total} 个条件已达成。
          </p>
        </div>
        <div className="modal__footer">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            返回
          </button>
        </div>
      </div>
    </div>
  );
}
export default EndingPanel;
