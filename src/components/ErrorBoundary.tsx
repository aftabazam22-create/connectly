import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { getFirebaseConsoleUrl, isQuotaExceededError } from '../lib/firebase';
import { parseStructuredError } from '../lib/validation';

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error): void {
    console.error('CONNECTLY ErrorBoundary caught error:', error);
  }

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const parsed = parseStructuredError(this.state.error);
    const quota = isQuotaExceededError(parsed.message);

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-lg w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-4">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {quota ? 'Daily Firestore Quota Reached' : 'Something went wrong'}
            </h1>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
            {quota
              ? 'Your free-tier daily Firestore quota has been reached. Quota resets daily at midnight Pacific.'
              : parsed.message || 'An unexpected error interrupted this view.'}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 text-sm font-medium transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Reload App
            </button>

            {quota && (
              <a
                href={getFirebaseConsoleUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Open Firebase Console
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
