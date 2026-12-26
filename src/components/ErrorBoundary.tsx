import React from 'react';
import { isChunkLoadErrorMessage } from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Changing resetKey (e.g. active navigation tab) automatically clears caught route errors */
  resetKey?: string;
  /** Inline mode renders a contained recovery card instead of taking over full screen */
  inline?: boolean;
  /** Optional fallback callback (e.g. jump back to workspace) */
  onFallbackHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
  autoRetried: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isChunkError: false,
      autoRetried: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    const msg = error?.message || 'Unexpected runtime error';
    return {
      hasError: true,
      errorMessage: msg,
      isChunkError: isChunkLoadErrorMessage(msg),
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
    // Automatic one-shot soft retry for transient JS chunk failures
    if (isChunkLoadErrorMessage(error?.message || '') && !this.state.autoRetried) {
      window.setTimeout(() => {
        this.setState({
          hasError: false,
          errorMessage: '',
          isChunkError: false,
          autoRetried: true,
        });
      }, 350);
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({
        hasError: false,
        errorMessage: '',
        isChunkError: false,
        autoRetried: false,
      });
    }
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isChunkError: false,
      autoRetried: false,
    });
  };

  handleHardReload = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('_r', String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      const containerClass = this.props.inline
        ? 'my-8 flex items-center justify-center p-4'
        : 'min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6';

      return (
        <div data-testid="error-boundary-recovery" className={containerClass}>
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-700 font-semibold">
                {this.state.isChunkError
                  ? 'Module Chunk Recovery / 动态模块加载降级恢复'
                  : 'Application Recovery / 系统异常恢复'}
              </div>
              <h1 className="text-lg font-bold text-slate-900">
                {this.state.isChunkError
                  ? '前端模块加载中断（已启用自动重试与降级保护）'
                  : '当前视图遇到临时异常，工作台数据仍完整保留'}
              </h1>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 break-all">
              {this.state.errorMessage}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="error-boundary-retry-btn"
                onClick={this.handleReset}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                重试加载模块 / Retry View
              </button>
              {this.props.onFallbackHome && (
                <button
                  type="button"
                  onClick={() => {
                    this.handleReset();
                    this.props.onFallbackHome?.();
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  降级返回研究工作台
                </button>
              )}
              <button
                type="button"
                onClick={this.handleHardReload}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                刷新最新资源
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
