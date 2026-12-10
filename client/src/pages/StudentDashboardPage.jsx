import {
  ArrowRight,
  Bell,
  CheckCircle2,
  PackageCheck,
  PackageSearch,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { WorkflowTracker } from '../components/WorkflowTracker';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api, getApiError } from '../services/api';

export function StudentDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState({
    lost: [],
    found: [],
    matches: [],
    claims: [],
    notifications: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/lost/my-reports'),
      api.get('/found/my-reports'),
      api.get('/matches/my-matches'),
      api.get('/claims/my-claims'),
      api.get('/notifications'),
    ])
      .then(([lostRes, foundRes, matchRes, claimRes, notifRes]) => {
        if (!active) return;
        setData({
          lost: lostRes.data.items || [],
          found: foundRes.data.items || [],
          matches: matchRes.data.matches || [],
          claims: claimRes.data.claims || [],
          notifications: notifRes.data.notifications || [],
        });
      })
      .catch((err) => {
        if (active) setError(getApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const recoveredCount =
    data.lost.filter((i) => i.status === 'recovered').length +
    data.found.filter((i) => i.status === 'recovered').length;

  let workflowStep = 1;
  if (data.claims.some((c) => c.status === 'recovered')) workflowStep = 13;
  else if (data.claims.some((c) => c.status === 'approved_pending_handover')) workflowStep = 12;
  else if (data.claims.length > 0) workflowStep = 11;
  else if (data.matches.length > 0) workflowStep = 9;
  else if (data.lost.length > 0 || data.found.length > 0) workflowStep = 3;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Welcome, {user?.name?.split(' ')[0]}
            </h1>
            <p className="text-sm text-slate-600">
              Monitor your lost &amp; found submissions, AI confidence matches, and verification progress.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/report-lost"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            >
              <PackageSearch className="h-4 w-4" aria-hidden="true" />
              Report Lost
            </Link>
            <Link
              to="/report-found"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              <PackageCheck className="h-4 w-4" aria-hidden="true" />
              Report Found
            </Link>
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'My Lost Reports', value: data.lost.length, icon: PackageSearch, tone: 'text-blue-600 bg-blue-50' },
            { label: 'My Found Reports', value: data.found.length, icon: PackageCheck, tone: 'text-violet-600 bg-violet-50' },
            { label: 'AI Potential Matches', value: data.matches.length, icon: Sparkles, tone: 'text-indigo-600 bg-indigo-50' },
            { label: 'Items Recovered', value: recoveredCount, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">{card.label}</span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.tone}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {loading ? '—' : card.value}
                </p>
              </div>
            );
          })}
        </div>

        <WorkflowTracker currentStep={workflowStep} />

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Potential Matches Preview */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Top AI Matches</h2>
              <Link to="/matches" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
                Open Match Center
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500">Loading matches...</p>
            ) : data.matches.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                No AI matches identified yet. Submit a lost or found report to trigger the multi-agent pipeline.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.matches.slice(0, 4).map((m) => (
                  <li
                    key={m._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {m.lostItemId?.itemName || m.foundItemId?.category}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        Confidence: {m.overallScore}% • {m.foundItemId?.foundLocation}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusBadge status={m.status} />
                      <Link
                        to="/matches"
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Inspect
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Notifications */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Bell className="h-4 w-4 text-violet-600" aria-hidden="true" />
                Recent Notifications
              </h2>
              <Link to="/notifications" className="text-xs font-semibold text-blue-600 hover:underline">
                View all
              </Link>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500">Loading notifications...</p>
            ) : data.notifications.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                You have no notifications yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.notifications.slice(0, 4).map((n) => (
                  <li
                    key={n._id}
                    className={`rounded-xl border p-3.5 ${
                      n.isRead ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                      {!n.isRead ? (
                        <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="Unread" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
