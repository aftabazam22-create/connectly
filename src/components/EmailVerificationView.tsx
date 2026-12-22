import React, { useState } from 'react';
import { MailCheck, RefreshCw, LogOut, Send } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useAuth } from '../contexts/AuthContext';
import { getFriendlyAuthError } from '../lib/firebase';

export const EmailVerificationView: React.FC = () => {
  const { user, resendVerification, refreshAuthUser, logout, notify } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleRefresh = async () => {
    setBusy(true);
    try {
      const verified = await refreshAuthUser();
      if (!verified) {
        notify('Email is not verified yet. Please click the link in your inbox.', 'info');
      } else {
        notify('Email verified. Continuing to profile setup.', 'success');
      }
    } catch (err) {
      notify(getFriendlyAuthError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    try {
      await resendVerification();
    } catch (err) {
      notify(getFriendlyAuthError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <div className="flex justify-center mb-5">
          <BrandMark size="lg" />
        </div>

        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 mb-4">
          <MailCheck className="h-6 w-6" />
        </div>

        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white mb-2">
          Verify your email address
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
          To keep CONNECTLY accounts authentic and protect private data, we sent a verification
          link to{' '}
          <span className="font-medium text-slate-900 dark:text-white">{user?.email}</span>. Open
          it and click the link, then refresh your status below.
        </p>

        <div className="space-y-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleRefresh}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-3 px-4 text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" />
            I verified my email
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleResend}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 py-3 px-4 text-sm font-medium transition-colors disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            Resend verification link
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};
