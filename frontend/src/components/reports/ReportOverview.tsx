import { ReportGallery } from './ReportGallery';
import { ArrowDownRight, CheckCircle2, CircleAlert, Film, MapPinned } from 'lucide-react';
import type { DiagramScene } from '@/features/inspection/diagram-template';
import type { ReportContent, ReportFinding } from '@/features/inspection/report-content';
import type { IInspectionReport } from '@/features/inspection/types';

const tones = {
    excellent: 'bg-teal-600',
    good: 'bg-teal-600',
    fair: 'bg-amber-500',
    poor: 'bg-rose-500',
};
const fuel = {
    empty: 'Empty',
    quarter: '¼ tank',
    half: '½ tank',
    threequarters: '¾ tank',
    full: 'Full',
};

function Coverage({ findings }: { findings: ReportFinding[] }) {
    const assessed = findings.filter((f) => f.outcome === 'assessed');
    const poor = assessed.filter((f) => f.condition === 'poor').length;
    const fair = assessed.filter((f) => f.condition === 'fair').length;
    return (
        <>
            <span className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                {findings.map((f) => (
                    <span
                        key={f.id}
                        className={`flex-1 ${f.condition ? tones[f.condition] : 'bg-slate-400'}`}
                    />
                ))}
            </span>
            <span className="text-xs text-muted-foreground">
                {assessed.length}/{findings.length} assessed{poor > 0 && ` · ${poor} poor`}
                {fair > 0 && ` · ${fair} fair`}
            </span>
        </>
    );
}

export function ReportOverview({
    report,
    content,
    diagrams,
    idPrefix,
}: {
    report: IInspectionReport;
    content: ReportContent;
    diagrams: DiagramScene[];
    idPrefix: string;
}) {
    const findings = content.sections.flatMap((section) => section.findings);
    const assessed = findings.filter((f) => f.outcome === 'assessed').length;
    const urgent = findings.filter((f) => f.severity === 'urgent').length;
    const limited = findings.filter((f) => f.outcome === 'not_inspected').length;
    const na = findings.filter((f) => f.outcome === 'not_applicable').length;
    const passed = report.passedInspection;
    const videoCount = content.videos?.length ?? 0;
    return (
        <>
            <section
                aria-label="Inspection summary"
                className="overflow-hidden rounded-2xl border bg-card shadow-sm"
            >
                <div className="space-y-5 bg-slate-950 p-5 text-white sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-300">
                                Inspector outcome
                            </h2>
                            <div className="mt-1 flex items-center gap-2 text-2xl font-semibold">
                                {passed === undefined ? (
                                    'Not recorded'
                                ) : passed ? (
                                    <>
                                        <CheckCircle2 className="text-teal-300" />
                                        Passed
                                    </>
                                ) : (
                                    <>
                                        <CircleAlert className="text-rose-300" />
                                        Failed
                                    </>
                                )}
                            </div>
                        </div>
                        <span className="text-xs text-slate-300">
                            Revision {report.version} ·{' '}
                            {report.submittedAt
                                ? new Date(report.submittedAt).toLocaleDateString()
                                : 'Draft'}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-700 pt-4 sm:grid-cols-4">
                        <div>
                            <strong className="block text-xl tabular-nums">
                                {assessed}/{findings.length}
                            </strong>
                            <span className="text-sm text-slate-300">Assessed</span>
                        </div>
                        <div>
                            <strong className={`block text-xl ${urgent ? 'text-rose-300' : ''}`}>
                                {urgent}
                            </strong>
                            <span className="text-sm text-slate-300">Urgent</span>
                        </div>
                        <div>
                            <strong className="block text-xl">{limited}</strong>
                            <span className="text-sm text-slate-300">Not inspected</span>
                        </div>
                        <div>
                            <strong className="block text-xl">{na}</strong>
                            <span className="text-sm text-slate-300">Not applicable</span>
                        </div>
                    </div>
                </div>
                <div className="space-y-4 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
                        <span>
                            Odometer{' '}
                            <strong>
                                {report.mileage ? `${report.mileage} miles` : 'Not recorded'}
                            </strong>
                        </span>
                        <span>
                            Fuel{' '}
                            <strong>
                                {report.fuelLevel ? fuel[report.fuelLevel] : 'Not recorded'}
                            </strong>
                        </span>
                        <ReportGallery photos={content.photos} />
                        {videoCount > 0 && (
                            <a
                                className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4"
                                href={`#${idPrefix}videos`}
                            >
                                <Film size={16} />
                                {videoCount} {videoCount === 1 ? 'video' : 'videos'}
                            </a>
                        )}
                    </div>
                    {(urgent > 0 || limited > 0) && (
                        <div className="flex flex-wrap gap-3 text-sm font-semibold">
                            {urgent > 0 && (
                                <a
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-rose-100 px-3 text-rose-950"
                                    href={`#${idPrefix}actions`}
                                >
                                    View urgent actions
                                    <ArrowDownRight size={16} />
                                </a>
                            )}
                            {limited > 0 && (
                                <a
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-muted px-3"
                                    href={`#${idPrefix}limitations`}
                                >
                                    See inspection limits
                                    <ArrowDownRight size={16} />
                                </a>
                            )}
                        </div>
                    )}
                    {report.recommendations && (
                        <div className="rounded-lg border-l-4 border-blue-500 bg-muted p-4">
                            <h3 className="mb-1 font-semibold">Inspector recommendations</h3>
                            <p className="whitespace-pre-wrap break-words text-sm">
                                {report.recommendations}
                            </p>
                        </div>
                    )}
                    {report.additionalNotes && (
                        <div>
                            <h3 className="font-semibold">Notes and limitations</h3>
                            <p className="whitespace-pre-wrap break-words text-sm">
                                {report.additionalNotes}
                            </p>
                        </div>
                    )}
                </div>
            </section>
            <nav
                aria-label="Report sections"
                id={`${idPrefix}overview`}
                className="scroll-mt-4 space-y-4"
            >
                {diagrams.length > 0 && (
                    <div className="space-y-2">
                        <h2 className="flex items-center gap-2 text-lg font-semibold">
                            <MapPinned size={18} />
                            Vehicle diagrams
                        </h2>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {diagrams.map(({ template, rows }) => (
                                <a
                                    key={template.kind}
                                    href={`#${idPrefix}diagram-${template.kind}`}
                                    className="flex items-center justify-between gap-2 rounded-xl border bg-card p-3 text-sm hover:bg-muted"
                                >
                                    <span className="font-medium">{template.title}</span>
                                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        {rows.length} recorded <ArrowDownRight size={16} />
                                    </span>
                                </a>
                            ))}
                        </div>
                    </div>
                )}
                {!!content.sections.length && (
                    <div className="space-y-3">
                        <h2 className="text-lg font-semibold">Checklist overview</h2>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                            {[
                                [tones.good, 'Good or excellent'],
                                [tones.fair, 'Fair'],
                                [tones.poor, 'Poor'],
                                ['bg-slate-400', 'Not assessed'],
                            ].map(([tone, name]) => (
                                <span key={name} className="inline-flex items-center gap-1.5">
                                    <span
                                        aria-hidden="true"
                                        className={`size-2.5 rounded-full ${tone}`}
                                    />
                                    {name}
                                </span>
                            ))}
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {content.sections.map((section) => (
                                <a
                                    key={section.id}
                                    href={`#${idPrefix}section-${section.id}`}
                                    className="grid min-w-0 gap-2 rounded-xl border bg-card p-4 hover:bg-muted"
                                >
                                    <span className="flex items-start justify-between gap-2 break-words text-sm font-semibold">
                                        <span className="min-w-0">{section.title}</span>
                                        <ArrowDownRight size={16} className="shrink-0" />
                                    </span>
                                    <Coverage findings={section.findings} />
                                </a>
                            ))}
                        </div>
                    </div>
                )}
            </nav>
        </>
    );
}
