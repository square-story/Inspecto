import { diagramTemplates } from '@/features/inspection/diagram-template';
import { DiagramEditor } from '@/components/inspector/DiagramEditor';
import { ReportCorrection } from '@/components/inspector/ReportCorrection';
import { ReportHistory } from '@/components/reports/ReportHistory';
import { ReportDocument } from '@/components/reports/ReportDocument';
import { ReportStatus } from '@/features/inspection/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FormProvider, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
    CardFooter,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { InspectionService } from '@/services/inspection.service';
import type { Inspection } from '@/features/inspection/types';
import {
    reportFormSchema,
    ReportFormValues,
    initialReport,
    completionIssues,
    ReportIssue,
} from '@/features/inspection/report-form';
import { ReportTextField, ReportSelect } from '@/components/inspector/ReportFields';
import { ReportSectionEditor } from '@/components/inspector/ReportFindingEditor';
import {
    ReportEvidenceEditor,
    ReportEvidenceHandle,
} from '@/components/inspector/ReportEvidenceEditor';

const AUTOSAVE_IDLE_MS = 15_000;

export type InspectionFormValues = ReportFormValues;
function ReportJumpBar() {
    const sections = useWatch<ReportFormValues, 'content.sections'>({ name: 'content.sections' });
    return (
        <nav
            aria-label="Jump to report section"
            className="flex min-w-0 gap-2 overflow-x-auto pb-1"
        >
            {diagramTemplates.map((template) => (
                <Button
                    key={template.kind}
                    asChild
                    variant="secondary"
                    className="min-h-11 shrink-0"
                >
                    <a href={`#${template.id}`}>{template.jumpLabel}</a>
                </Button>
            ))}
            <Button asChild variant="outline" className="min-h-11 shrink-0">
                <a href="#photo-evidence">Photos</a>
            </Button>
            {sections.map((section, index) => (
                <Button asChild key={section.id} variant="outline" className="min-h-11 shrink-0">
                    <a href={`#edit-section-${index}`}>
                        <span className="max-w-48 truncate">
                            {section.title || `Section ${index + 1}`}
                        </span>
                    </a>
                </Button>
            ))}
        </nav>
    );
}
export default function InspectionReportPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [inspection, setInspection] = useState<Inspection>();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [saveMode, setSaveMode] = useState<'background' | 'manual'>();
    const saving = !!saveMode;
    const [composing, setComposing] = useState(false);
    const [newerEdits, setNewerEdits] = useState(false);
    const editSequence = useRef(0);
    const [uploadsPending, setPendingUploads] = useState(false);
    const [diagramOpen, setDiagramOpen] = useState(false);
    const pendingWork = uploadsPending || diagramOpen;
    const [saveState, setSaveState] = useState('Not saved');
    const [issues, setIssues] = useState<ReportIssue[]>([]);
    const [conflict, setConflict] = useState(false);
    const [reviewing, setReviewing] = useState(false);
    const evidence = useRef<ReportEvidenceHandle>(null);
    const version = useRef(0);
    const savingRef = useRef(false);
    const form = useForm<ReportFormValues>({ resolver: zodResolver(reportFormSchema) });
    const sections = useFieldArray({
        control: form.control,
        name: 'content.sections',
        keyName: 'fieldKey',
    });
    const dirty = form.formState.isDirty || newerEdits;
    const recoveryKey = `inspecto-report-${id}`;
    useEffect(() => {
        let active = true;
        setLoading(true);
        setLoadError('');
        setNewerEdits(false);
        setPendingUploads(false);
        setDiagramOpen(false);
        setSaveState('Not saved');
        setConflict(false);
        setReviewing(false);
        void (async () => {
            try {
                const data = await InspectionService.getInspectionById(id || '');
                if (!data) throw new Error('Inspection not found');
                if (!active) return;
                setInspection(data);
                version.current = data.report?.version ?? 0;
                form.reset(initialReport(data));
                if (data.report?.pdfStatus === 'failed')
                    setSaveState(
                        'Previous publication failed. Your draft is saved; review and retry.',
                    );
                if (data.report?.status === 'completed') setSaveState('Report submitted');
            } catch {
                if (active)
                    setLoadError(
                        'Unable to load this inspection. Return to the inspection list and try again.',
                    );
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [id, form]);
    const storeRecovery = useCallback(() => {
        try {
            sessionStorage.setItem(
                recoveryKey,
                JSON.stringify({ values: form.getValues(), version: version.current }),
            );
        } catch {
            // Storage is optional. Server saves remain authoritative.
        }
    }, [form, recoveryKey]);
    useEffect(() => {
        const subscription = form.watch((_, info) => {
            if (!info.name) return;
            editSequence.current++;
            setReviewing(false);
            storeRecovery();
        });
        return () => subscription.unsubscribe();
    }, [form, storeRecovery]);
    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
            if (dirty || pendingWork) {
                event.preventDefault();
                event.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty, pendingWork]);
    const save = useCallback(
        async (values: ReportFormValues, draft: boolean, automatic = false) => {
            if (
                savingRef.current ||
                conflict ||
                pendingWork ||
                inspection?.report?.status === 'completed'
            )
                return;
            savingRef.current = true;
            const sentSequence = editSequence.current;
            setSaveMode(automatic ? 'background' : 'manual');
            setSaveState(draft ? 'Saving…' : 'Generating report…');
            try {
                const result = await InspectionService.submitInspectionReport(
                    values,
                    id || '',
                    draft,
                    version.current,
                );
                version.current = result.report.version;
                setInspection((current) =>
                    current ? { ...current, report: result.report } : current,
                );
                // A background response only acknowledges the snapshot it sent.
                const changed = sentSequence !== editSequence.current;
                form.reset(values, { keepValues: true, keepDirty: changed });
                setNewerEdits(changed);
                if (draft) storeRecovery();
                setSaveState(
                    changed
                        ? 'Unsaved changes'
                        : draft
                          ? `Saved at ${new Date().toLocaleTimeString()}`
                          : 'Report submitted',
                );
                if (!draft) {
                    sessionStorage.removeItem(recoveryKey);
                    toast.success('Report submitted successfully');
                    navigate('/inspector/dashboard/inspection');
                } else if (!automatic) toast.success('Draft saved');
            } catch (error) {
                const message = isAxiosError<{ message?: string }>(error)
                    ? error.response?.data?.message || 'Unable to save. Try again.'
                    : 'Unable to save. Try again.';
                setSaveState(message);
                // A publication request may have saved a new version before failing; reload it before retrying.
                if (
                    (isAxiosError(error) && error.response?.status === 409) ||
                    (!draft &&
                        (!isAxiosError(error) || !error.response || error.response.status >= 500))
                )
                    setConflict(true);
                if (!automatic) toast.error(message);
            } finally {
                savingRef.current = false;
                setSaveMode(undefined);
            }
        },
        [
            conflict,
            pendingWork,
            inspection?.report?.status,
            id,
            form,
            navigate,
            recoveryKey,
            storeRecovery,
        ],
    );
    useEffect(() => {
        if (!dirty || loading || saving || pendingWork || conflict || composing) return;
        let timer: number;
        const schedule = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                const parsed = reportFormSchema.safeParse(form.getValues());
                if (parsed.success) void save(parsed.data, true, true);
            }, AUTOSAVE_IDLE_MS);
        };
        schedule();
        // isDirty only flips on the first change. Restart on every edit, including field arrays.
        const subscription = form.watch(schedule);
        return () => {
            subscription.unsubscribe();
            window.clearTimeout(timer);
        };
    }, [dirty, loading, saving, pendingWork, conflict, composing, form, save]);
    function review(values: ReportFormValues) {
        const missing = completionIssues(values);
        setIssues(missing);
        setReviewing(missing.length === 0);
    }
    function recover() {
        try {
            const stored = JSON.parse(sessionStorage.getItem(recoveryKey) || 'null') as {
                values: unknown;
                version: number;
            } | null;
            const parsed = reportFormSchema.safeParse(stored?.values);
            if (!stored || !parsed.success) {
                toast.error('No valid local draft is available');
                return;
            }
            if (stored.version !== version.current) {
                toast.error(
                    'Local draft belongs to an older version; reload and compare before restoring.',
                );
                return;
            }
            form.reset(parsed.data, { keepDefaultValues: true });
            toast.success('Local draft restored');
        } catch {
            toast.error('Unable to restore local draft');
        }
    }
    if (loading) return <Skeleton className="h-64 w-full" />;
    if (loadError || !inspection) return <p role="alert">{loadError || 'Inspection not found'}</p>;
    const readOnly =
        inspection.report?.status === 'completed' ||
        (inspection.report?.pdfStatus === 'generating' &&
            (!inspection.report.processingStartedAt ||
                Date.now() - new Date(inspection.report.processingStartedAt).getTime() <
                    10 * 60_000));
    if (inspection.report?.status === 'completed')
        return (
            <div className="container mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
                <Button variant="ghost" onClick={() => navigate('/inspector/dashboard/inspection')}>
                    Back to inspections
                </Button>
                <ReportDocument report={inspection.report} />
                <ReportCorrection
                    inspectionId={inspection._id}
                    version={inspection.report.version}
                    onStarted={(report) => {
                        version.current = report.version;
                        const updated = { ...inspection, report };
                        setInspection(updated);
                        form.reset(initialReport(updated));
                        setSaveState('Correction draft started');
                    }}
                />
                <ReportHistory inspectionId={inspection._id} version={inspection.report.version} />
            </div>
        );
    return (
        <div className="container mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
            <Button
                variant="ghost"
                onClick={() => {
                    if (
                        (!dirty && !pendingWork) ||
                        window.confirm('Leave this report? Unsaved changes may be lost.')
                    )
                        navigate('/inspector/dashboard/inspection');
                }}
            >
                Back to inspections
            </Button>
            <Card>
                <CardHeader>
                    <CardTitle>Inspection report</CardTitle>
                    <CardDescription>
                        {inspection.bookingReference} · {inspection.vehicle?.make}{' '}
                        {inspection.vehicle?.vehicleModel} ·{' '}
                        {inspection.vehicle?.registrationNumber}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <p role="status" aria-live="polite">
                        {saveState}
                    </p>
                    <p>
                        Record observations and link evidence to each finding. Drafts save after 15
                        seconds of inactivity. Autosave pauses during photo capture, uploads and
                        annotation.
                    </p>
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        onClick={recover}
                        disabled={readOnly || saving || pendingWork || conflict}
                    >
                        Restore local draft
                    </Button>
                    {(conflict || inspection.report?.pdfStatus === 'generating') && (
                        <Button onClick={() => window.location.reload()}>
                            Reload saved report
                        </Button>
                    )}
                </CardFooter>
            </Card>
            <FormProvider {...form}>
                <ReportJumpBar />
                <form
                    onCompositionStart={() => setComposing(true)}
                    onCompositionEnd={() => setComposing(false)}
                    onSubmit={form.handleSubmit(review, () => {
                        setIssues([
                            { message: 'Complete the highlighted fields before reviewing.' },
                        ]);
                        setReviewing(false);
                    })}
                    className="flex flex-col gap-6"
                >
                    <fieldset
                        disabled={readOnly || saveMode === 'manual' || conflict}
                        className="flex min-w-0 flex-col gap-6"
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle>Inspection details</CardTitle>
                            </CardHeader>
                            <CardContent className="grid gap-4 sm:grid-cols-2">
                                <ReportTextField name="mileage" label="Odometer reading (miles)" />
                                <ReportSelect
                                    name="fuelLevel"
                                    label="Fuel level"
                                    options={[
                                        ['empty', 'Empty'],
                                        ['quarter', 'Quarter'],
                                        ['half', 'Half'],
                                        ['threequarters', 'Three quarters'],
                                        ['full', 'Full'],
                                    ]}
                                />
                                <ReportSelect
                                    name="passedInspection"
                                    label="Overall assessment"
                                    options={[
                                        ['true', 'Passed'],
                                        ['false', 'Failed'],
                                    ]}
                                />
                            </CardContent>
                        </Card>
                        {diagramTemplates.map((template) => (
                            <DiagramEditor
                                key={template.kind}
                                template={template}
                                disabled={readOnly || saving || conflict}
                                pending={uploadsPending}
                                onEditing={setDiagramOpen}
                                onPhoto={(part, mode) =>
                                    evidence.current?.open({ kind: template.kind, part }, mode)
                                }
                            />
                        ))}
                        <ReportEvidenceEditor
                            ref={evidence}
                            suggestedPhotos={inspection.reportChecklist?.suggestedPhotos}
                            onPendingChange={setPendingUploads}
                        />
                        {sections.fields.map((section, index) => (
                            <ReportSectionEditor
                                key={section.fieldKey}
                                index={index}
                                onPhotoAction={(findingId, mode) =>
                                    evidence.current?.open({ kind: 'finding', id: findingId }, mode)
                                }
                                requiredIds={inspection.reportChecklist?.sections.flatMap(
                                    (section) =>
                                        section.items
                                            .filter((item) => item.required)
                                            .map((item) => item.id),
                                )}
                                remove={() => sections.remove(index)}
                            />
                        ))}
                        <Button
                            type="button"
                            variant="outline"
                            disabled={sections.fields.length >= 30}
                            onClick={() =>
                                sections.append({
                                    id: crypto.randomUUID(),
                                    title: 'Additional checks',
                                    findings: [],
                                })
                            }
                        >
                            Add section
                        </Button>
                        <ReportTextField
                            name="additionalNotes"
                            label="General notes and limitations"
                            multiline
                        />
                        <ReportTextField
                            name="recommendations"
                            label="Overall recommendations"
                            multiline
                        />
                    </fieldset>
                    {issues.length > 0 && (
                        <div role="alert">
                            <h2>Before submitting</h2>
                            <ul className="list-disc pl-5">
                                {issues.map((issue) => (
                                    <li key={`${issue.target}-${issue.message}`}>
                                        {issue.target ? (
                                            <a
                                                href={`#${issue.target}`}
                                                className="underline"
                                                onClick={(event) => {
                                                    event.preventDefault();
                                                    const target = document.getElementById(
                                                        issue.target!,
                                                    );
                                                    target?.scrollIntoView({
                                                        behavior: 'smooth',
                                                        block: 'center',
                                                    });
                                                    target?.focus();
                                                }}
                                            >
                                                {issue.message}
                                            </a>
                                        ) : (
                                            issue.message
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {reviewing && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Ready to submit</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ReportDocument
                                    report={{
                                        ...form.getValues(),
                                        status: ReportStatus.DRAFT,
                                        version: version.current,
                                    }}
                                />
                                <p>
                                    {form.getValues('content.sections').length} sections and{' '}
                                    {form.getValues('content.photos').length} photos. Submitted
                                    reports cannot be edited.
                                </p>
                            </CardContent>
                            <CardFooter className="flex gap-3">
                                <Button
                                    type="button"
                                    disabled={saving || pendingWork || conflict}
                                    onClick={() =>
                                        void form.handleSubmit((values) => {
                                            const missing = completionIssues(values);
                                            if (missing.length) {
                                                setIssues(missing);
                                                setReviewing(false);
                                            } else void save(values, false);
                                        })()
                                    }
                                >
                                    Confirm submission
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setReviewing(false)}
                                >
                                    Continue editing
                                </Button>
                            </CardFooter>
                        </Card>
                    )}
                    <div className="flex flex-wrap gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={readOnly || saving || pendingWork || conflict}
                            onClick={() =>
                                void form.handleSubmit(
                                    (values) => save(values, true),
                                    () =>
                                        setIssues([
                                            {
                                                message:
                                                    'Complete the highlighted fields to save this draft.',
                                            },
                                        ]),
                                )()
                            }
                        >
                            Save draft
                        </Button>
                        <Button
                            type="submit"
                            disabled={readOnly || saving || pendingWork || conflict}
                        >
                            Review report
                        </Button>
                    </div>
                </form>
            </FormProvider>
        </div>
    );
}
