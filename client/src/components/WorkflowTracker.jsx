import { CheckCircle2, Circle, Sparkles } from 'lucide-react';

const WORKFLOW_STAGES = [
  '1. Lost Report',
  '2. Saved in DB',
  '3. Orchestrator',
  '4. Vision Agent',
  '5. Description Agent',
  '6. Context Agent',
  '7. Matching Agent',
  '8. Ranked Matches',
  '9. Notified',
  '10. Claim Submitted',
  '11. Private Verify',
  '12. Handover Ready',
  '13. Recovered',
];

export function WorkflowTracker({ currentStep = 1 }) {
  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      aria-label="13-step AI matching workflow tracker"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              End-to-End Multi-Agent Recovery Pipeline
            </h2>
            <p className="text-xs text-slate-500">
              Live progress across all 13 orchestration, matching, verification, and handover stages
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          Stage {Math.min(13, Math.max(1, currentStep))} / 13
        </span>
      </div>

      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {WORKFLOW_STAGES.map((label, idx) => {
          const stepNum = idx + 1;
          const isCompleted = stepNum <= currentStep;
          const isCurrent = stepNum === currentStep;
          return (
            <li
              key={label}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs transition ${
                isCurrent
                  ? 'border-violet-400 bg-violet-50 font-semibold text-violet-900 ring-2 ring-violet-200'
                  : isCompleted
                  ? 'border-emerald-200 bg-emerald-50/70 font-medium text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
              {isCompleted ? (
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isCurrent ? 'text-violet-600' : 'text-emerald-600'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden="true" />
              )}
              <span className="truncate">{label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
