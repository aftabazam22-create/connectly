import React, { useState } from 'react';
import { ExternalLink, HardDrive, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import {
  firebaseProjectInfo,
  getFirebaseStorageConsoleUrl,
  getFirebaseStorageRulesConsoleUrl,
} from '../lib/firebase';

interface StorageSetupBannerProps {
  compact?: boolean;
  errorMessage?: string | null;
}

export const StorageSetupBanner: React.FC<StorageSetupBannerProps> = ({
  compact = false,
  errorMessage,
}) => {
  const [expanded, setExpanded] = useState(!compact);

  return (
    <div
      role="status"
      className="rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/35 p-3.5 text-xs text-amber-950 dark:text-amber-100 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          <HardDrive className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              Media uploads need Firebase Storage setup
            </p>
            {errorMessage && (
              <p className="text-amber-800 dark:text-amber-300 break-words">
                {errorMessage}
              </p>
            )}
            <p className="text-amber-800/90 dark:text-amber-300/90">
              Text-only posts and profile updates still work. Photos and videos require enabling Storage in your Firebase Console.
            </p>
          </div>
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:underline"
          >
            {expanded ? 'Hide steps' : 'Setup steps'}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {expanded && (
        <div className="space-y-2.5 pt-2 border-t border-amber-200 dark:border-amber-800/60">
          <div className="grid sm:grid-cols-2 gap-2 text-[11px] bg-white/70 dark:bg-slate-900/60 rounded-lg p-2.5 border border-amber-200/70 dark:border-amber-900/50">
            <div>
              <span className="text-amber-700 dark:text-amber-400 block">Project ID</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white break-all">
                {firebaseProjectInfo.projectId}
              </span>
            </div>
            <div>
              <span className="text-amber-700 dark:text-amber-400 block">Configured Bucket</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white break-all">
                {firebaseProjectInfo.storageBucket}
              </span>
            </div>
          </div>

          <ol className="list-decimal list-inside space-y-1 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
            <li>Open Firebase Console and select <span className="font-mono font-semibold">{firebaseProjectInfo.projectId}</span>.</li>
            <li>Go to <span className="font-semibold">Build → Storage</span> and click <span className="font-semibold">Get started</span>.</li>
            <li>Choose a region and confirm (enabling Storage may require billing/plan setup depending on your project region and current Firebase requirements).</li>
            <li>Confirm the bucket matches <span className="font-mono">{firebaseProjectInfo.storageBucket}</span>.</li>
            <li>Open the <span className="font-semibold">Rules</span> tab, paste the project&apos;s <span className="font-mono">storage.rules</span>, and click <span className="font-semibold">Publish</span>.</li>
            <li>Return here and test uploading a small JPG or PNG photo.</li>
          </ol>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href={getFirebaseStorageConsoleUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-semibold transition-colors"
            >
              Open Storage Console <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href={getFirebaseStorageRulesConsoleUrl()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-[11px] font-medium transition-colors"
            >
              Open Storage Rules <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <p className="flex items-start gap-1.5 text-[10px] text-amber-800/80 dark:text-amber-300/80">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            CONNECTLY never fakes uploads or stores temporary blob URLs in Firestore.
          </p>
        </div>
      )}
    </div>
  );
};
