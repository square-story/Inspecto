import { ReportOverview } from './ReportOverview';
import { ReportVideo } from './ReportVideo';
import { VehicleDiagram } from './VehicleDiagram';
import { reportDiagrams } from '@/features/inspection/diagram-template';
import { ReportDamageMap } from './ReportDamageMap';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { IInspectionReport } from '@/features/inspection/types';
import { projectReport } from '@/features/inspection/report-content';
import { ReportPhotoImage } from './ReportPhoto';

const label = (value: string) => value.replace(/_/g, ' ');
export function ReportDocument({
    inspectionId,
    report,
    idPrefix = `report-${report.version}-`,
}: {
    inspectionId: string;
    report: IInspectionReport;
    idPrefix?: string;
}) {
    const content = projectReport(report);
    const findings = content.sections.flatMap((section) =>
        section.findings.map((finding) => ({ ...finding, sectionTitle: section.title })),
    );
    const priority = { urgent: 0, repair_soon: 1, monitor: 2 };
    const actions = findings
        .filter((finding) => finding.severity || finding.recommendedAction)
        .sort(
            (a, b) =>
                (a.severity ? priority[a.severity] : 3) - (b.severity ? priority[b.severity] : 3),
        );
    const limitations = findings.filter((finding) => finding.outcome === 'not_inspected');
    const linked = new Set(findings.flatMap((finding) => finding.photoIds));
    const diagrams = reportDiagrams(content);
    for (const { rows } of diagrams) {
        for (const { mark } of rows) mark.photoIds.forEach((id) => linked.add(id));
    }
    const photo = (id: string) => {
        const item = content.photos.find((photo) => photo.id === id);
        return item ? (
            <figure key={id} className="flex flex-col gap-2">
                <ReportPhotoImage publicId={item.publicId} caption={item.caption} />
                {item.originalPublicId && (
                    <details>
                        <summary>Original evidence</summary>
                        <ReportPhotoImage
                            publicId={item.originalPublicId}
                            caption="Original evidence"
                        />
                    </details>
                )}
                <figcaption>
                    Photo {content.photos.indexOf(item) + 1}: {item.caption || 'No caption'}
                    {item.location ? ` · ${item.location}` : ''}
                </figcaption>
            </figure>
        ) : null;
    };
    return (
        <div className="flex min-w-0 flex-col gap-6 break-words">
            <ReportOverview
                report={report}
                content={content}
                diagrams={diagrams}
                idPrefix={idPrefix}
            />
            {limitations.length > 0 && (
                <Card className="scroll-mt-4" id={`${idPrefix}limitations`}>
                    <CardHeader>
                        <CardTitle>Inspection limitations</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="flex list-disc flex-col gap-2 pl-5">
                            {limitations.map((item) => (
                                <li key={item.id}>
                                    <a
                                        className="font-semibold underline underline-offset-4"
                                        href={`#${idPrefix}finding-${item.id}`}
                                    >
                                        {item.sectionTitle} / {item.title}
                                    </a>
                                    : {label(item.outcome)}
                                    {item.reason ? ` — ${item.reason}` : ''}
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            )}
            {actions.length > 0 && (
                <Card className="scroll-mt-4" id={`${idPrefix}actions`}>
                    <CardHeader>
                        <CardTitle>Recommended actions</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ol className="flex list-decimal flex-col gap-3 pl-5">
                            {actions.map((item) => (
                                <li key={item.id}>
                                    <a
                                        className="font-semibold underline underline-offset-4"
                                        href={`#${idPrefix}finding-${item.id}`}
                                    >
                                        {item.sectionTitle} / {item.title}
                                    </a>{' '}
                                    · {item.severity ? label(item.severity) : 'Action recorded'}
                                    <p className="whitespace-pre-wrap break-words">
                                        {item.recommendedAction || item.observation}
                                    </p>
                                </li>
                            ))}
                        </ol>
                    </CardContent>
                </Card>
            )}
            {!!content.videos?.length && (
                <Card id={`${idPrefix}videos`} className="scroll-mt-4">
                    <CardHeader>
                        <CardTitle>Video evidence</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">
                        {content.videos.map((clip) => (
                            <ReportVideo key={clip.id} inspectionId={inspectionId} clip={clip} />
                        ))}
                    </CardContent>
                </Card>
            )}
            {diagrams.map((scene) => (
                <Card
                    key={scene.template.kind}
                    className="scroll-mt-4"
                    id={`${idPrefix}diagram-${scene.template.kind}`}
                >
                    <CardHeader>
                        <CardTitle className="flex flex-wrap items-center justify-between gap-3">
                            {scene.template.title}
                            <a
                                href={`#${idPrefix}overview`}
                                className="text-xs font-medium text-muted-foreground underline"
                            >
                                Back to overview
                            </a>
                        </CardTitle>
                        {'description' in scene.template && (
                            <p className="text-sm text-muted-foreground">
                                {scene.template.description}
                            </p>
                        )}
                    </CardHeader>
                    <CardContent className="grid min-w-0 gap-6 lg:grid-cols-2">
                        <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">
                                Select a numbered {scene.template.noun} for its notes and evidence.
                            </p>
                            <VehicleDiagram scene={scene} anchorPrefix={idPrefix} />
                        </div>
                        <ol className="min-w-0 space-y-4">
                            {scene.rows.map(({ part, mark, readings }) => (
                                <li
                                    key={part.id}
                                    id={`${idPrefix}${scene.template.noun}-${part.id}`}
                                    tabIndex={-1}
                                    className="scroll-mt-6 space-y-2 border-b pb-4 target:bg-muted"
                                >
                                    <h3 className="font-semibold">
                                        {part.number}. {part.label}
                                    </h3>
                                    <p className="flex items-center gap-2 text-sm">
                                        <span
                                            className="size-3 shrink-0 rounded-full border border-black/10"
                                            style={{ background: part.fill }}
                                        />
                                        {[part.condition, ...mark.issues].join(' · ')}
                                    </p>
                                    {readings && (
                                        <p className="font-medium tabular-nums">{readings}</p>
                                    )}
                                    {mark.note && (
                                        <p className="whitespace-pre-wrap break-words">
                                            {mark.note}
                                        </p>
                                    )}
                                    {mark.photoIds.map(photo)}
                                </li>
                            ))}
                        </ol>
                    </CardContent>
                </Card>
            ))}
            {findings.some((finding) => finding.damageLocation) && (
                <Card>
                    <CardHeader>
                        <CardTitle>Damage locations</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ReportDamageMap
                            anchorPrefix={idPrefix}
                            markers={findings.flatMap((finding) =>
                                finding.damageLocation
                                    ? [
                                          {
                                              id: finding.id,
                                              title: `${finding.sectionTitle} / ${finding.title}`,
                                              ...finding.damageLocation,
                                          },
                                      ]
                                    : [],
                            )}
                        />
                    </CardContent>
                </Card>
            )}

            {content.sections.map((section) => (
                <section
                    key={section.id}
                    id={`${idPrefix}section-${section.id}`}
                    className="flex scroll-mt-4 flex-col gap-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-2">
                        <h2 className="text-lg font-semibold">{section.title}</h2>
                        <a
                            href={`#${idPrefix}overview`}
                            className="text-xs font-medium text-muted-foreground underline"
                        >
                            Back to overview
                        </a>
                    </div>
                    {section.findings.map((finding) => (
                        <Card
                            key={finding.id}
                            id={`${idPrefix}finding-${finding.id}`}
                            className="scroll-mt-4 shadow-none target:ring-2 target:ring-blue-500"
                        >
                            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-4">
                                <CardTitle className="min-w-0 leading-tight">
                                    {finding.title}
                                </CardTitle>
                                <div className="flex flex-wrap gap-2">
                                    {finding.outcome !== 'assessed' && (
                                        <Badge variant="outline" className="capitalize">
                                            {label(finding.outcome)}
                                        </Badge>
                                    )}
                                    {finding.condition && (
                                        <Badge
                                            className={`capitalize ${finding.condition === 'poor' ? 'bg-rose-100 text-rose-900' : finding.condition === 'fair' ? 'bg-amber-100 text-amber-900' : 'bg-teal-100 text-teal-900'}`}
                                        >
                                            {finding.condition}
                                        </Badge>
                                    )}
                                    {finding.severity && (
                                        <Badge
                                            variant={
                                                finding.severity === 'urgent'
                                                    ? 'destructive'
                                                    : 'outline'
                                            }
                                        >
                                            {label(finding.severity)}
                                        </Badge>
                                    )}
                                </div>
                            </CardHeader>
                            {(finding.location ||
                                finding.reason ||
                                finding.observation ||
                                finding.recommendedAction ||
                                finding.measurements.length > 0 ||
                                finding.photoIds.length > 0) && (
                                <CardContent className="flex flex-col gap-3 px-4 pb-4 text-sm">
                                    {finding.location && <p>Location: {finding.location}</p>}
                                    {finding.reason && (
                                        <p className="whitespace-pre-wrap break-words">
                                            Reason: {finding.reason}
                                        </p>
                                    )}
                                    {finding.observation && (
                                        <p className="whitespace-pre-wrap break-words">
                                            Observation: {finding.observation}
                                        </p>
                                    )}
                                    {finding.recommendedAction && (
                                        <p className="whitespace-pre-wrap break-words">
                                            Recommended action: {finding.recommendedAction}
                                        </p>
                                    )}
                                    {finding.measurements.length > 0 && (
                                        <dl className="grid grid-cols-2 gap-2">
                                            {finding.measurements.map((item) => (
                                                <div key={item.id}>
                                                    <dt>
                                                        {item.label}
                                                        {item.location ? ` (${item.location})` : ''}
                                                    </dt>
                                                    <dd>
                                                        {item.value} {item.unit}
                                                    </dd>
                                                </div>
                                            ))}
                                        </dl>
                                    )}
                                    {finding.photoIds.length > 0 && (
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            {finding.photoIds.map(photo)}
                                        </div>
                                    )}
                                </CardContent>
                            )}
                        </Card>
                    ))}
                </section>
            ))}
            {content.photos.some((item) => !linked.has(item.id)) && (
                <Card>
                    <CardHeader>
                        <CardTitle>General photo evidence</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">
                        {content.photos
                            .filter((item) => !linked.has(item.id))
                            .map((item) => photo(item.id))}
                    </CardContent>
                </Card>
            )}
            <p>
                This report records observations at the time of inspection. Uninspected areas are
                limitations; future vehicle performance is not guaranteed.
            </p>
        </div>
    );
}
