export function ConfidenceBar({ label, score, weightLabel }) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score || 0)));
  const barColor =
    safeScore >= 80
      ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
      : safeScore >= 60
      ? 'bg-gradient-to-r from-blue-600 to-violet-600'
      : 'bg-slate-400';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-slate-700">
          {label}
          {weightLabel ? (
            <span className="ml-1 text-slate-400">({weightLabel})</span>
          ) : null}
        </span>
        <span className="font-semibold text-slate-900">{safeScore}%</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label={label}
        aria-valuenow={safeScore}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${safeScore}%` }}
        />
      </div>
    </div>
  );
}
