import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Flag,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AiModePill, StatusBadge } from '../components/StatusBadge';
import { AppLayout } from '../layouts/AppLayout';
import { api, getApiError } from '../services/api';

export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState({ stats: {}, recentLogs: [] });
  const [reports, setReports] = useState({ lostItems: [], foundItems: [] });
  const [claims, setClaims] = useState([]);
  const [logs, setLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('claims');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [dashRes, repRes, claimRes, logRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/reports'),
        api.get('/admin/claims'),
        api.get('/admin/agent-logs'),
      ]);
      setDashboard(dashRes.data);
      setReports(repRes.data);
      setClaims(claimRes.data.claims || []);
      setLogs(logRes.data.logs || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load admin analytics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleClaimDecision = async (claimId, decision) => {
    try {
      await api.patch(`/admin/claims/${claimId}/decision`, {
        decision,
        adminNotes: `Admin action: ${decision}`,
      });
      await loadAdminData();
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const handleFlagToggle = async (type, id, currentFlag) => {
    try {
      await api.patch(`/admin/reports/${type}/${id}/flag`, {
        isFlagged: !currentFlag,
        flagReason: !currentFlag ? 'Flagged for suspicious activity by admin' : '',
      });
      await loadAdminData();
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const stats = dashboard.stats || {};

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Admin Monitoring &amp; AI Governance
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor multi-agent execution logs, adjudicate escalated claims, and review flagged reports.
            </p>
          </div>
          <button
            type="button"
            onClick={loadAdminData}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh Data
          </button>
        </div>

        {error ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Total Reports', value: stats.totalReports ?? '—', icon: Activity },
            { label: 'AI Matches', value: stats.totalMatches ?? '—', icon: Sparkles },
            { label: 'Recoveries', value: stats.successfulRecoveries ?? '—', icon: CheckCircle2 },
            { label: 'Pending Claims', value: stats.pendingClaims ?? '—', icon: AlertTriangle },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>{k.label}</span>
                  <Icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {loading ? '—' : k.value}
                </p>
              </div>
            );
          })}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3" role="tablist">
          {[
            { id: 'claims', label: `Claims Queue (${claims.length})` },
            { id: 'logs', label: `AI Agent Logs (${logs.length})` },
            {
              id: 'reports',
              label: `All Reports (${(reports.lostItems?.length || 0) + (reports.foundItems?.length || 0)})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Claims Tab */}
        {activeTab === 'claims' ? (
          <div className="space-y-3">
            {claims.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
                No claims submitted yet.
              </div>
            ) : (
              claims.map((claim) => (
                <div key={claim._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Claimant: {claim.claimantId?.name} ({claim.claimantId?.studentId})
                      </p>
                      <p className="text-xs text-slate-500">
                        Item: {claim.matchId?.lostItemId?.itemName || claim.matchId?.foundItemId?.category} • Attempts:{' '}
                        {claim.attemptCount} • Score: {claim.verificationResults?.score ?? 'Pending'}%
                      </p>
                    </div>
                    <StatusBadge status={claim.status} />
                  </div>

                  {claim.verificationResults?.rationale ? (
                    <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      {claim.verificationResults.rationale}
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {claim.status !== 'approved_pending_handover' && claim.status !== 'recovered' ? (
                      <button
                        type="button"
                        onClick={() => handleClaimDecision(claim._id, 'approve')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve for Handover
                      </button>
                    ) : null}
                    {claim.status !== 'recovered' ? (
                      <button
                        type="button"
                        onClick={() => handleClaimDecision(claim._id, 'recover')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Confirm Handover &amp; Recovered
                      </button>
                    ) : null}
                    {claim.status !== 'rejected' && claim.status !== 'recovered' ? (
                      <button
                        type="button"
                        onClick={() => handleClaimDecision(claim._id, 'reject')}
                        className="rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Reject Claim
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {/* Agent Logs Tab */}
        {activeTab === 'logs' ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Agent</th>
                  <th className="px-4 py-3 font-semibold">Stage / Task</th>
                  <th className="px-4 py-3 font-semibold">Mode</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                  <th className="px-4 py-3 font-semibold">Output Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                      {log.agentName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p className="font-medium">{log.stage}</p>
                      <p className="text-slate-500">{log.task}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <AiModePill isSimulated={log.isSimulatedAI} compact />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {log.executionTime} ms
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 font-mono text-[11px] text-slate-600">
                      {JSON.stringify(log.output)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* All Reports Tab */}
        {activeTab === 'reports' ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Lost Reports
              </h2>
              {(reports.lostItems || []).map((item) => (
                <div key={item._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{item.itemName}</p>
                    <p className="text-xs text-slate-500">
                      {item.userId?.name} • {item.lastSeenLocation}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} />
                    <button
                      type="button"
                      onClick={() => handleFlagToggle('lost', item._id, item.isFlagged)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-rose-50"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.isFlagged ? 'Unflag' : 'Flag'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Found Reports
              </h2>
              {(reports.foundItems || []).map((item) => (
                <div key={item._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.category} ({item.colour})
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.finderId?.name} • {item.foundLocation}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} />
                    <button
                      type="button"
                      onClick={() => handleFlagToggle('found', item._id, item.isFlagged)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-rose-50"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.isFlagged ? 'Unflag' : 'Flag'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </AppLayout>
  );
}
