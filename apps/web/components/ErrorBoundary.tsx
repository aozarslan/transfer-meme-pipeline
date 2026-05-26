"use client";

import { Component, type ReactNode } from "react";
import { AlertCircle, RefreshCcw } from "lucide-react";

type State = {
  hasError: boolean;
  error: Error | null;
};

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    // eslint-disable-next-line no-console
    console.error("[ErrorBoundary] Component crashed", error, info);
  }

  reset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-8">
          <div className="max-w-md text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/15 flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-red-400" />
            </div>
            <h2 className="text-xl font-bold mb-2">Bir şeyler ters gitti</h2>
            <p className="text-sm text-[var(--color-text-muted)] mb-6">
              {this.state.error?.message || "Beklenmedik bir hata oluştu."}
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={this.reset}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm"
              >
                <RefreshCcw className="w-4 h-4" /> Tekrar dene
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg border border-[var(--color-border)] text-sm hover:bg-[var(--color-surface-2)]"
              >
                Sayfayı yenile
              </button>
            </div>
            {process.env.NODE_ENV === "development" && this.state.error?.stack && (
              <details className="mt-6 text-left">
                <summary className="text-xs text-[var(--color-text-muted)] cursor-pointer">
                  Stack trace (sadece dev'de)
                </summary>
                <pre className="mt-2 text-[10px] p-3 rounded bg-[var(--color-bg)] overflow-x-auto text-red-300">
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
