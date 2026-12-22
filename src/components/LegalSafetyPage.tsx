import React, { useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { firebaseProjectInfo } from '../lib/firebase';
import { submitAccountRequest } from '../lib/profileService';
import { parseStructuredError } from '../lib/validation';
import { AppRoute, LegalTab, VALIDATION_LIMITS } from '../types/connectly';

interface LegalSafetyPageProps {
  activeTab: LegalTab;
  onChangeTab: (tab: LegalTab) => void;
  onNavigate: (route: AppRoute, legalTab?: LegalTab) => void;
  standalone?: boolean;
}

const TABS: { id: LegalTab; label: string }[] = [
  { id: 'terms', label: 'Terms of Service' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'guidelines', label: 'Community Guidelines' },
  { id: 'support', label: 'Support' },
  { id: 'architecture', label: 'Architecture' },
];

export const LegalSafetyPage: React.FC<LegalSafetyPageProps> = ({
  activeTab,
  onChangeTab,
  onNavigate,
  standalone = false,
}) => {
  const { user, notify } = useAuth();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.emailVerified) {
      notify('Please sign in with a verified account to submit a support request.', 'info');
      return;
    }
    setBusy(true);
    try {
      await submitAccountRequest(user.uid, 'support', subject, message);
      setSubject('');
      setMessage('');
      notify('Support message submitted to CONNECTLY.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const inner = (
    <div className="space-y-6">
      {standalone && (
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to CONNECTLY
          </button>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors"
          >
            Sign In
          </button>
        </div>
      )}

      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          Safety, Legal & Platform Transparency
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Clear policies and architecture notes. Have qualified legal counsel review before broad public launch.
        </p>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 min-w-max">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        {activeTab === 'terms' && (
          <>
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Terms of Service (Phase 1 Draft)
            </h2>
            <p>
              By creating an account on CONNECTLY, you agree to provide accurate account details,
              protect your login credentials, and respect the rights and safety of other members.
            </p>
            <p>
              Usernames are reserved uniquely on a first-come, atomic basis and must not impersonate
              other individuals, organizations, or platform administrators.
            </p>
            <p>
              CONNECTLY reserves the right to restrict, suspend, or remove accounts that violate
              Community Guidelines, abuse platform infrastructure, or attempt unauthorized access.
            </p>
          </>
        )}

        {activeTab === 'privacy' && (
          <>
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Privacy Policy & Data Handling
            </h2>
            <p>
              Public profile information (display name, unique username, bio, optional website, and
              public avatar) is stored in <span className="font-mono text-xs">/users/{'{uid}'}</span>.
              Private details such as your email address, optional birthday, private location, and
              notification preferences are isolated in{' '}
              <span className="font-mono text-xs">/users/{'{uid}'}/private/info</span>, readable
              only by you and verified platform administrators.
            </p>
            <p>
              Passwords are never stored in Cloud Firestore and are handled exclusively by Firebase
              Authentication. Precise geolocation is never enabled or collected by default.
            </p>
            <p>
              Data storage, backups, quotas, and retention depend on the underlying Firebase project
              plan and configuration. Permanent account deletion requests can be initiated anytime
              from Settings → Account Status.
            </p>
          </>
        )}

        {activeTab === 'guidelines' && (
          <>
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Community Guidelines
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>Treat all members respectfully; harassment, hate speech, and threats are prohibited.</li>
              <li>Do not share private personal data of others without explicit permission.</li>
              <li>Do not upload executable files, malware, spam, or deceptive links.</li>
              <li>Younger members should use privacy-first account defaults (private account and restricted messaging).</li>
              <li>Never attempt to bypass Firestore security rules, impersonate admins, or spoof verification badges.</li>
            </ul>
          </>
        )}

        {activeTab === 'support' && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
                Contact & Support
              </h2>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                Submit a support message directly to Firestore for review on the administrator
                dashboard. You can also inspect creator details on the{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('admin-info')}
                  className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                >
                  Admin Information page
                </button>
                .
              </p>
            </div>

            {user?.emailVerified ? (
              <form onSubmit={handleSupportSubmit} className="space-y-4 max-w-xl">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.REQUEST_SUBJECT_MAX}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="How can we help?"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    required
                    maxLength={VALIDATION_LIMITS.REQUEST_MESSAGE_MAX}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your issue or question..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {busy ? 'Sending...' : 'Send support message'}
                </button>
              </form>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5">
                <p className="text-sm text-slate-700 dark:text-slate-300 mb-3">
                  Please sign in with a verified account to submit a tracked support ticket.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('auth')}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
                >
                  Sign In to Contact Support
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'architecture' && (
          <div className="space-y-4">
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Firebase Configuration & Security Architecture
            </h2>
            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Project ID</dt>
                <dd className="font-mono text-xs text-slate-900 dark:text-white">
                  {firebaseProjectInfo.projectId}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Database ID</dt>
                <dd className="font-mono text-xs text-slate-900 dark:text-white truncate">
                  {firebaseProjectInfo.databaseId}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Auth Providers</dt>
                <dd className="text-xs text-slate-900 dark:text-white text-right">
                  Google Sign-In active · Email/Password requires Firebase Console toggle
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Security Rules</dt>
                <dd className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  firestore.rules (Default-Deny, PII Isolated)
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Storage Rules</dt>
                <dd className="font-mono text-xs text-slate-700 dark:text-slate-300">
                  storage.rules (5 MB JPEG/PNG/WebP limit)
                </dd>
              </div>
            </dl>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2">
              Required repository documentation files: <span className="font-mono">firebase-blueprint.json</span>,{' '}
              <span className="font-mono">firestore.rules</span>,{' '}
              <span className="font-mono">firestore.indexes.json</span>,{' '}
              <span className="font-mono">security_spec.md</span>,{' '}
              <span className="font-mono">storage.rules</span>, and{' '}
              <span className="font-mono">docs/DATABASE_SCHEMA.md</span>.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">{inner}</div>
      </div>
    );
  }

  return inner;
};
