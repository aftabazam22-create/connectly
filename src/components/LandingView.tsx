import React from 'react';
import {
  ArrowRight,
  Lock,
  ShieldCheck,
  UserCheck,
  Sun,
  Moon,
  MapPin,
  Code2,
  ChevronRight,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import {
  AdminInfoConfig,
  AppRoute,
  LegalTab,
  PLATFORM_ROADMAP,
} from '../types/connectly';
import { useTheme } from '../contexts/ThemeContext';

interface LandingViewProps {
  adminInfo: AdminInfoConfig;
  onNavigate: (route: AppRoute, legalTab?: LegalTab) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ adminInfo, onNavigate }) => {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 rounded-lg"
          >
            <BrandMark size="sm" />
            <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white">
              CONNECTLY
            </span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#foundation"
              className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <button
              type="button"
              onClick={() => onNavigate('admin-info')}
              className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              Admin Info
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal', 'guidelines')}
              className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              Safety
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal', 'privacy')}
              className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <p className="text-sm font-medium text-sky-600 dark:text-sky-400 mb-4">
                Connect Everyone · Phase 1 Foundation
              </p>
              <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] tracking-tight text-slate-900 dark:text-white mb-6">
                A calmer global social platform built for real ownership.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                CONNECTLY pairs clean mobile-first design with strict privacy isolation, verified
                accounts, and transparent engineering. Join the Phase 1 foundation to claim your
                unique handle and configure your account.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('auth')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Create your account
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin-info')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  About the founder
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {resolvedTheme === 'dark' ? (
                    <>
                      <Sun className="h-4 w-4" />
                      Light
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4" />
                      Dark
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10">
                <div className="flex items-center justify-center mb-8">
                  <div className="rounded-3xl bg-black p-6 shadow-2xl shadow-sky-900/20 ring-1 ring-white/10">
                    <BrandMark size="xl" className="h-32 w-32 rounded-2xl ring-0" />
                  </div>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <UserCheck className="h-5 w-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Verified identity & unique handles
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                        Atomic username reservation backed by Cloud Firestore rules.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Lock className="h-5 w-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Private data stays private
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                        Emails, birthdays, and preferences are isolated in owner-only storage.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="h-5 w-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Honest phased rollout
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                        No mock feeds or fake buttons—every active feature uses real Firebase state.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Founder highlight linking directly to Admin Information Page */}
        <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                Platform Creator & Administrator
              </p>
              <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                {adminInfo.fullName}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Code2 className="h-4 w-4 text-slate-400" />
                  {adminInfo.roleTitle}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {adminInfo.city ? `${adminInfo.city}, ${adminInfo.country}` : adminInfo.country}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                {adminInfo.missionStatement}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('admin-info')}
              className="inline-flex items-center gap-2 self-start md:self-center px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Open Admin Information
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Foundation & Phased Roadmap */}
        <section id="foundation" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white mb-3">
              Six-phase development plan
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              CONNECTLY is engineered in deliberate, verifiable phases. Phase 1 establishes real
              authentication, hardened database rules, profile management, and transparent admin
              information before social modules go live.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PLATFORM_ROADMAP.map((item) => (
              <div
                key={item.phase}
                className={`rounded-2xl border p-6 flex flex-col ${
                  item.state === 'Active'
                    ? 'border-sky-500/50 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-3">
                  <span className="font-mono tabular-nums font-medium text-slate-500 dark:text-slate-400">
                    {item.phase}
                  </span>
                  <span
                    className={`font-medium ${
                      item.state === 'Active'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.state}
                  </span>
                </div>
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4 flex-1">
                  {item.summary}
                </p>
                <div className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
                  {item.modules.join(' · ')}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <BrandMark size="sm" />
            <span>CONNECTLY · Created by {adminInfo.fullName}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('admin-info')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Admin Info
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal', 'terms')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal', 'privacy')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal', 'guidelines')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Guidelines
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal', 'support')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Support
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
