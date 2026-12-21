/**
 * components/admin/ErrorBoundary.jsx
 *
 * Catches runtime React render exceptions within admin pages.
 * Displays a custom diagnostic crash panel with restart actions.
 */

import React from 'react';
import { ShieldAlert, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  constructor(props: React.PropsWithChildren) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught admin layout exception:', error, errorInfo);
  }

  handleRestart = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="card mx-auto my-12 flex max-w-xl flex-col items-center justify-center space-y-4 p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
            <ShieldAlert size={26} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Component Crash Detected</h2>
            <p className="text-slate-400 text-xs mt-1 leading-relaxed">
              A runtime rendering error occurred in this section of the admin workspace.
            </p>
          </div>
          {this.state.error && (
            <pre className="max-w-full overflow-auto rounded-lg border border-red-200 bg-red-50 p-3 text-left font-mono text-[10px] text-red-700">
              {this.state.error.toString()}
            </pre>
          )}
          <button
            onClick={this.handleRestart}
            className="btn-secondary text-xs py-2 px-4 flex items-center gap-1.5"
          >
            <RefreshCw size={13} />
            Reload Workspace
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
