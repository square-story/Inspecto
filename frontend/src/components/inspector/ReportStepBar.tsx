import { Check, LockKeyhole } from 'lucide-react';
import type { reportSteps } from '@/features/inspection/report-steps';

export function ReportStepBar({
    flow,
    disabled,
    go,
}: {
    flow: ReturnType<typeof reportSteps>;
    disabled: boolean;
    go: (index: number) => void;
}) {
    const { steps, index, limit, active } = flow;
    return (
        <nav aria-label="Report progress" className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <strong>
                    Step {index + 1} of {steps.length} · {active.title}
                </strong>
                <span className="text-muted-foreground">{limit} steps completed</span>
            </div>
            <div className="flex gap-1" aria-hidden="true">
                {steps.map((step, i) => (
                    <span
                        key={step.key}
                        className={`h-1.5 flex-1 rounded-full ${i === index ? 'bg-blue-500' : i < limit ? 'bg-emerald-500' : 'bg-muted'}`}
                    />
                ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
                {steps.map((step, i) => (
                    <button
                        key={step.key}
                        type="button"
                        disabled={disabled || i > limit || i === index}
                        onClick={() => go(i)}
                        aria-current={i === index ? 'step' : undefined}
                        className={`inline-flex min-h-11 max-w-full items-center gap-1 rounded-md border px-3 text-sm ${i === index ? 'border-primary bg-primary text-primary-foreground' : i > limit ? 'text-muted-foreground' : 'hover:bg-muted'}`}
                    >
                        {i < limit ? (
                            <Check size={15} aria-label="Completed" />
                        ) : i > limit ? (
                            <LockKeyhole size={13} aria-label="Locked" />
                        ) : null}
                        <span className="truncate">{step.title}</span>
                    </button>
                ))}
            </div>
        </nav>
    );
}
