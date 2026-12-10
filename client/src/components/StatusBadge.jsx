import { Cpu, Sparkles } from 'lucide-react';

const STATUS_STYLES = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  matched: 'bg-violet-50 text-violet-700 border-violet-200',
  claim_pending: 'bg-amber-50 text-amber-800 border-amber-200',
  pending: 'bg-blue-50 text-blue-700 border-blue-200',
  claimed: 'bg-amber-50 text-amber-800 border-amber-200',
  pending_questions: 'bg-amber-50 text-amber-800 border-amber-200',
  pending_review: 'bg-orange-50 text-orange-800 border-orange-200',
  approved_pending_handover: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  recovered: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  flagged: 'bg-rose-100 text-rose-800 border-rose-300',
  closed: 'bg-slate-100 text-slate-700 border-slate-200',
  strong: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  possible: 'bg-blue-50 text-blue-700 border-blue-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
};

const LABELS = {
  open: 'Open',
  matched: 'AI Matched',
  claim_pending: 'Claim Pending',
  pending: 'Awaiting Action',
  claimed: 'Claimed',
  pending_questions: 'Awaiting Answers',
  pending_review: 'Admin Review',
  approved_pending_handover: 'Approved — Ready for Handover',
  verified: 'Verified',
  recovered: 'Recovered',
  rejected: 'Rejected',
  flagged: 'Flagged',
  closed: 'Closed',
  strong: 'Strong Match (80–100%)',
  possible: 'Possible Match (60–79%)',
  low: 'Low Confidence (<60%)',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = LABELS[status] || status;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      {label}
    </span>
  );
}

export function AiModePill({ isSimulated, compact = false }) {
  if (isSimulated) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
        title="Gemini API key not configured; running transparent deterministic simulation"
      >
        <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
        {compact ? 'Simulated AI' : 'Simulated Demo AI Mode'}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-violet-300 bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-800"
      title="Powered by Google Gemini multimodal API"
    >
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
      {compact ? 'Gemini AI' : 'Google Gemini Multimodal Active'}
    </span>
  );
}
