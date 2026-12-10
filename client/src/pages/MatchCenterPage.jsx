import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfidenceBar } from '../components/ConfidenceBar';
import { AiModePill, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api, getApiError } from '../services/api';

export function MatchCenterPage() {
  const { user, refreshUnreadCount } = useAuth();
  const navigate = useNavigate();
  const [matches, setMatches] = useState([]);
  const [claimsByMatch, setClaimsByMatch] = useState({});
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');

  const loadMatches = async () => {
    setLoading(true);
    setError('');
    try {
      const [matchRes, claimRes] = await Promise.all([
        api.get('/matches/my-matches'),
        api.get('/claims/my-claims'),
      ]);
      setMatches(matchRes.data.matches || []);
      const map = {};
      for (const c of claimRes.data.claims || []) {
        const mId = c.matchId?._id || c.matchId;
        if (mId) map[mId] = c;
      }
      setClaimsByMatch(map);
    } catch (err) {
      setError(getApiError(err, 'Failed to load AI matches.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const handleInitiateClaim = async (matchId) => {
    setActionLoadingId(matchId);
    setError('');
    try {
      const { data } = await api.post('/claims', { matchId });
      await refreshUnreadCount();
      navigate(`/verify/${data.claim._id}`);
    } catch (err) {
      setError(getApiError(err, 'Unable to initiate claim.'));
    } finally {
      setActionLoadingId('');
    }
  };

  const handleRejectMatch = async (matchId) => {
    setActionLoadingId(matchId);
    setError('');
    try {
      await api.patch(`/matches/${matchId}/reject`);
      await loadMatches();
    } catch (err) {
      setError(getApiError(err, 'Unable to reject match.'));
    } finally {
      setActionLoadingId('');
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">AI Match Center</h1>
            <p className="mt-1 text-sm text-slate-600">
              Side-by-side explainable multi-agent scoring (40% Image • 30% Description • 15% Location • 15% Time).
            </p>
          </div>
          <button
            type="button"
            onClick={loadMatches}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh Matches
          </button>
        </div>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading AI match evaluations...
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-violet-500" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No potential matches yet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Once a lost report and found report share compatible traits, our Orchestrator will surface them here.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {matches.map((match) => {
              const lost = match.lostItemId || {};
              const found = match.foundItemId || {};
              const existingClaim = claimsByMatch[match._id];
              const isLostOwner = lost.userId === user?.id || lost.userId?._id === user?.id;

              return (
                <article
                  key={match._id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-lg font-bold text-slate-900">
                        {match.overallScore}% Match Confidence
                      </span>
                      <StatusBadge status={match.confidenceTier} />
                      <StatusBadge status={match.status} />
                      <AiModePill isSimulated={match.isSimulatedAI} compact />
                    </div>
                    <div className="text-xs text-slate-500">
                      Detected {new Date(match.createdAt).toLocaleString()}
                    </div>
                  </div>

                  <div className="grid gap-6 p-6 lg:grid-cols-3">
                    {/* Side-by-Side Comparison */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                            Lost Report
                          </span>
                          <Link
                            to={`/items/lost/${lost._id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                          >
                            Details <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                        {lost.imageUrl ? (
                          <img
                            src={lost.imageUrl}
                            alt={`Lost ${lost.itemName}`}
                            className="mb-3 h-36 w-full rounded-lg object-cover"
                          />
                        ) : (
                          <div className="mb-3 flex h-36 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">
                            <ImageIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
                            No photo uploaded
                          </div>
                        )}
                        <h3 className="font-semibold text-slate-900">{lost.itemName}</h3>
                        <p className="mt-1 text-xs text-slate-600">{lost.description}</p>
                        <p className="mt-2 text-xs text-slate-500">
                          <strong>Location:</strong> {lost.lastSeenLocation}
                        </p>
                        <p className="text-xs text-slate-500">
                          <strong>Colour / Brand:</strong> {lost.colour} {lost.brand ? `• ${lost.brand}` : ''}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-violet-700">
                            Found Submission
                          </span>
                          <Link
                            to={`/items/found/${found._id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                          >
                            Details <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                        {found.imageUrl ? (
                          <img
                            src={found.imageUrl}
                            alt={`Found ${found.category}`}
                            className="mb-3 h-36 w-full rounded-lg object-cover"
                          />
                        ) : (
                          <div className="mb-3 flex h-36 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">
                            <ImageIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
                            No photo uploaded
                          </div>
                        )}
                        <h3 className="font-semibold text-slate-900">{found.category}</h3>
                        <p className="mt-1 text-xs text-slate-600">{found.description}</p>
                        <p className="mt-2 text-xs text-slate-500">
                          <strong>Location:</strong> {found.foundLocation}
                        </p>
                        <p className="text-xs text-slate-500">
                          <strong>Colour / Brand:</strong> {found.colour} {found.brand ? `• ${found.brand}` : ''}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-4 sm:col-span-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Multi-Agent AI Explanation
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-700">
                          {match.explanation}
                        </p>
                      </div>
                    </div>

                    {/* Confidence Breakdown & Actions */}
                    <div className="flex flex-col justify-between space-y-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                      <div className="space-y-3">
                        <h4 className="text-sm font-semibold text-slate-900">Score Breakdown</h4>
                        <ConfidenceBar label="Image Similarity" score={match.imageScore} weightLabel="40%" />
                        <ConfidenceBar label="Description Semantics" score={match.descriptionScore} weightLabel="30%" />
                        <ConfidenceBar label="Location Proximity" score={match.locationScore} weightLabel="15%" />
                        <ConfidenceBar label="Time Plausibility" score={match.timeScore} weightLabel="15%" />
                      </div>

                      <div className="space-y-2.5 pt-2">
                        {existingClaim ? (
                          <Link
                            to={`/verify/${existingClaim._id}`}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Open Claim &amp; Verification
                          </Link>
                        ) : isLostOwner && match.status !== 'rejected' ? (
                          <button
                            type="button"
                            disabled={actionLoadingId === match._id}
                            onClick={() => handleInitiateClaim(match._id)}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                          >
                            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                            {actionLoadingId === match._id ? 'Preparing Questions...' : 'Claim & Verify Ownership'}
                          </button>
                        ) : null}

                        {match.status === 'pending' ? (
                          <button
                            type="button"
                            disabled={actionLoadingId === match._id}
                            onClick={() => handleRejectMatch(match._id)}
                            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Not My Item (Reject Match)
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
