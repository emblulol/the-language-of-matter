import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

/** 界面级兜底，避免单个面板的错误整页白屏。 */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ui] 面板渲染失败', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="empty-state" role="alert">
          <strong>这一页出了问题</strong>
          <span className="small">{this.state.error.message}</span>
          <button
            type="button"
            className="btn btn--small"
            onClick={() => this.setState({ error: null })}
          >
            重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
