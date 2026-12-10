import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api, getApiError } from '../services/api';

export function VerificationPage() {
  const { claimId } = useParams();
  const { refreshUnreadCount } = useAuth();
  const [claim, setClaim] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadClaim = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/claims/${claimId}`);
      setClaim(data.claim);
    } catch (err) {
      setError(getApiError(err, 'Unable to load claim.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaim();
  }, [claimId]);

  const handleSubmitAnswers = async (e) => {
    e.preventDefault();
    setError('');
    const formatted = (claim.verificationQuestions || []).map((q) => ({
      questionId: q.questionId,
      answer: (answers[q.questionId] || '').trim(),
    }));

    if (formatted.some((a) => !a.answer)) {
      setError('Please answer every verification question before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post(`/claims/${claimId}/verify`, {
        answers: formatted,
      });
      setClaim(data.claim);
      await refreshUnreadCount();
    } catch (err) {
      if (err.response?.data?.claim) {
        setClaim(err.response.data.claim);
      }
      setError(getApiError(err, 'Verification attempt failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRecovery = async () => {
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`/claims/${claimId}/recover`, {
        adminNotes: 'Confirmed handover via claimant verification portal',
      });
      setClaim(data.claim);
      await refreshUnreadCount();
    } catch (err) {
      setError(getApiError(err, 'Failed to confirm recovery.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Ownership Verification</h1>
            <p className="mt-1 text-sm text-slate-600">
              Private AI verification protects belongings from false claims. Expected answers are never exposed.
            </p>
          </div>
          {claim ? <StatusBadge status={claim.status} /> : null}
        </div>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Loading verification workflow...
          </div>
        ) : claim ? (
          <div className="space-y-6">
            {claim.verificationResults ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-900">Latest Evaluation Result</h2>
                <p className="mt-1 text-sm text-slate-700">
                  Verdict: <strong className="uppercase">{claim.verificationResults.verdict}</strong> • Score:{' '}
                  <strong>{claim.verificationResults.score}%</strong> • Attempt {claim.attemptCount} of 3
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {claim.verificationResults.rationale}
                </p>
              </div>
            ) : null}

            {claim.status === 'approved_pending_handover' ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
                  <div className="space-y-3">
                    <h2 className="text-lg font-bold">Ownership Verified — Ready for Handover</h2>
                    <p className="text-sm">
                      Present handover code{' '}
                      <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-emerald-800">
                        {claim.handoverCode}
                      </span>{' '}
                      at the Campus Lost &amp; Found Desk to collect your item.
                    </p>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleConfirmRecovery}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {submitting ? 'Confirming...' : 'Confirm Item Recovered'}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {claim.status === 'recovered' ? (
              <div className="rounded-2xl border border-emerald-300 bg-emerald-100 p-6 text-emerald-950">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                  Item Successfully Recovered
                </h2>
                <p className="mt-1 text-sm">
                  Confirmed on {new Date(claim.recoveredAt || claim.updatedAt).toLocaleString()}.
                </p>
                <Link
                  to="/dashboard"
                  className="mt-4 inline-block rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white"
                >
                  Return to Dashboard
                </Link>
              </div>
            ) : null}

            {claim.status === 'pending_review' ? (
              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-6 text-orange-950">
                <h2 className="font-semibold">Escalated to Administrator Review</h2>
                <p className="mt-1 text-sm">
                  Your claim is queued for human verification by Campus Security / Student Affairs. You will receive a notification once reviewed.
                </p>
              </div>
            ) : null}

            {claim.status === 'pending_questions' ? (
              <form
                onSubmit={handleSubmitAnswers}
                className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                noValidate
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Lock className="h-4 w-4 text-violet-600" aria-hidden="true" />
                  Answer Private Verification Questions (Attempt {claim.attemptCount + 1} of 3)
                </div>

                {(claim.verificationQuestions || []).map((q, idx) => (
                  <div key={q.questionId} className="space-y-1.5">
                    <label
                      htmlFor={`q-${q.questionId}`}
                      className="block text-sm font-medium text-slate-800"
                    >
                      {idx + 1}. {q.prompt}
                    </label>
                    <textarea
                      id={`q-${q.questionId}`}
                      rows={2}
                      required
                      value={answers[q.questionId] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.questionId]: e.target.value,
                        }))
                      }
                      placeholder="Enter your private answer..."
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                ))}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {submitting ? 'Evaluating Answers...' : 'Submit Private Verification'}
                </button>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </AppLayout>
  );
}
