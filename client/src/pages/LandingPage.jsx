import {
  ArrowRight,
  Bell,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AiModePill } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

const AGENTS = [
  {
    name: 'Orchestrator Agent',
    role: 'Central Coordinator',
    desc: 'Coordinates the 13-stage workflow, logs agent executions, and routes claims.',
    icon: Layers,
  },
  {
    name: 'Vision Agent',
    role: 'Gemini Multimodal',
    desc: 'Extracts colours, brands, and visual traits and compares lost vs found photos.',
    icon: Camera,
  },
  {
    name: 'Description Agent',
    role: 'Semantic NLU',
    desc: 'Understands paraphrased descriptions like "black backpack" vs "dark college bag".',
    icon: BrainCircuit,
  },
  {
    name: 'Context Agent',
    role: 'Spatio-Temporal',
    desc: 'Scores campus location proximity and timestamp plausibility.',
    icon: MapPin,
  },
  {
    name: 'Matching Agent',
    role: 'Weighted Scorer',
    desc: 'Combines 40% Vision, 30% Text, 15% Location, 15% Time into ranked matches.',
    icon: Sparkles,
  },
  {
    name: 'Verification Agent',
    role: 'Private Gatekeeper',
    desc: 'Generates confidential questions from hidden owner facts; never exposes answers.',
    icon: Lock,
  },
  {
    name: 'Notification Agent',
    role: 'Real-Time Alerts',
    desc: 'Delivers safe, non-sensitive match, verification, and handover updates.',
    icon: Bell,
  },
];

export function LandingPage() {
  const { user, systemInfo } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api
      .get('/public/stats')
      .then((res) => setStats(res.data))
      .catch(() => setStats(null));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#070d1f]/95 text-white backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600">
              <Sparkles className="h-5 w-5 text-white" aria-hidden="true" />
            </span>
            <span className="text-lg">FindIt AI</span>
          </Link>

          <nav className="flex items-center gap-3" aria-label="Primary navigation">
            <div className="hidden sm:block">
              <AiModePill isSimulated={systemInfo.aiMode !== 'gemini'} compact />
            </div>
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:opacity-95"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:opacity-95"
                >
                  Get Started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="navy-hero px-4 py-16 text-white sm:px-6 sm:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-200">
                <ShieldCheck className="h-4 w-4 text-violet-300" aria-hidden="true" />
                Multi-Agent Campus Lost &amp; Found Platform
              </span>
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                Reuniting students with lost belongings through{' '}
                <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
                  collaborative AI
                </span>
                .
              </h1>
              <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
                FindIt AI pairs multimodal image analysis, semantic description matching, campus proximity scoring, and private ownership verification so lost ID cards, laptops, wallets, and bags return safely to their rightful owners.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to={user ? '/report-lost' : '/register'}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition hover:opacity-95"
                >
                  Report a Lost Item
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to={user ? '/report-found' : '/login'}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Report a Found Item
                </Link>
              </div>
            </div>

            {/* Live Database Stats */}
            <div className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: 'Active Lost Reports', value: stats ? stats.lostCount : '—' },
                { label: 'Found Submissions', value: stats ? stats.foundCount : '—' },
                { label: 'AI Matches Scored', value: stats ? stats.matchCount : '—' },
                { label: 'Confirmed Recoveries', value: stats ? stats.recoveredCount : '—' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur"
                >
                  <p className="text-2xl font-bold text-white sm:text-3xl">{stat.value}</p>
                  <p className="mt-1 text-xs font-medium text-slate-300">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              How FindIt AI Automates Recovery
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Every submission triggers a structured, privacy-preserving workflow rather than a public bulletin board.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Report Lost or Found',
                desc: 'Upload photos, campus location, timestamp, and confidential identifying notes.',
                icon: Camera,
              },
              {
                step: '02',
                title: 'Multi-Agent Matching',
                desc: 'Vision, Description, and Context agents score candidates using explainable 40/30/15/15 weights.',
                icon: BrainCircuit,
              },
              {
                step: '03',
                title: 'Private Ownership Proof',
                desc: 'Verification Agent asks hidden-detail questions without ever exposing expected answers.',
                icon: Lock,
              },
              {
                step: '04',
                title: 'Safe Campus Handover',
                desc: 'Approved claims receive a handover code and administrator confirmation.',
                icon: CheckCircle2,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-bold text-slate-400">STEP {item.step}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 7-Agent Architecture Overview */}
        <section className="border-t border-slate-200 bg-white px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                  7 Specialised AI Agents
                </h2>
                <p className="mt-2 text-sm text-slate-600 sm:text-base">
                  Modular Node.js agents coordinated by a central Orchestrator with full audit logging.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Clock className="h-4 w-4 text-blue-600" aria-hidden="true" />
                Weighted Confidence: 40% Image • 30% Description • 15% Location • 15% Time
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {AGENTS.map((agent) => {
                const Icon = agent.icon;
                return (
                  <div
                    key={agent.name}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
                  >
                    <div className="mb-3 flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">{agent.name}</h3>
                        <p className="text-xs font-medium text-violet-700">{agent.role}</p>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">{agent.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#0B1120] px-4 py-8 text-center text-xs text-slate-400">
        FindIt AI — Campus Intelligent Lost &amp; Found Platform • Privacy-First Multi-Agent Recovery
      </footer>
    </div>
  );
}
