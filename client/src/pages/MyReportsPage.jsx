import { CheckCircle2, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { AppLayout } from '../layouts/AppLayout';
import { api, getApiError } from '../services/api';

export function MyReportsPage() {
  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadReports = async () => {
    setLoading(true);
    try {
      const [lostRes, foundRes] = await Promise.all([
        api.get('/lost/my-reports'),
        api.get('/found/my-reports'),
      ]);
      setLostItems(lostRes.data.items || []);
      setFoundItems(foundRes.data.items || []);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleReanalyze = async (reportId) => {
    setMessage('');
    setError('');
    try {
      const { data } = await api.post(`/matches/analyze/${reportId}`);
      setMessage(`Re-ran AI orchestrator: ${data.matches?.length || 0} candidate match(es) scored.`);
      await loadReports();
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const handleMarkRecovered = async (id) => {
    await api.put(`/lost/${id}`, { status: 'recovered' });
    await loadReports();
  };

  const handleDeleteLost = async (id) => {
    await api.delete(`/lost/${id}`);
    await loadReports();
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Reports</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your submitted lost and found reports or re-run AI matching scans.
            </p>
          </div>
        </div>

        {message ? (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
            {message}
          </div>
        ) : null}
        {error ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Loading your reports...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Lost Reports */}
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Lost Reports ({lostItems.length})
              </h2>
              {lostItems.length === 0 ? (
                <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  No lost items reported yet.
                </p>
              ) : (
                lostItems.map((item) => (
                  <div key={item._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link to={`/items/lost/${item._id}`} className="font-semibold text-slate-900 hover:underline">
                          {item.itemName}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {item.category} • {item.lastSeenLocation}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{item.description}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleReanalyze(item._id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Run AI Scan
                      </button>
                      {item.status !== 'recovered' ? (
                        <button
                          type="button"
                          onClick={() => handleMarkRecovered(item._id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark Recovered
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDeleteLost(item._id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* Found Reports */}
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Found Reports ({foundItems.length})
              </h2>
              {foundItems.length === 0 ? (
                <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  No found items submitted yet.
                </p>
              ) : (
                foundItems.map((item) => (
                  <div key={item._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link to={`/items/found/${item._id}`} className="font-semibold text-slate-900 hover:underline">
                          {item.category} ({item.colour})
                        </Link>
                        <p className="text-xs text-slate-500">{item.foundLocation}</p>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{item.description}</p>
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => handleReanalyze(item._id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Run AI Scan
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
