import { ReportVideoEditor } from '@/components/inspector/ReportVideoEditor';
import { reportSteps } from '@/features/inspection/report-steps';
import { ReportStepBar } from '@/components/inspector/ReportStepBar';
import { diagramTemplates } from '@/features/inspection/diagram-template';
import { DiagramEditor, TyreYearTable } from '@/components/inspector/DiagramEditor';
import { ReportCorrection } from '@/components/inspector/ReportCorrection';
import { ReportHistory } from '@/components/reports/ReportHistory';
import { ReportDocument } from '@/components/reports/ReportDocument';
import { ReportStatus } from '@/features/inspection/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FormProvider, useFieldArray, useForm } from 'react-hook-form';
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
} from '@/features/inspection/report-form';
import { ReportTextField, ReportSelect } from '@/components/inspector/ReportFields';
import { ReportSectionEditor } from '@/components/inspector/ReportFindingEditor';
import {
    ReportEvidenceEditor,
    ReportEvidenceHandle,
} from '@/components/inspector/ReportEvidenceEditor';

const AUTOSAVE_IDLE_MS = 15_000;

export type InspectionFormValues = ReportFormValues;
function revealField(element: HTMLElement) {
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
        if (parent.hidden && parent.id) {
            document
                .querySelector<HTMLButtonElement>(`[aria-controls="${CSS.escape(parent.id)}"]`)
                ?.click();
        }
    }
    requestAnimationFrame(() => {
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'center' });
    });
}

function ReportJumpBar() {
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
            <Button asChild variant="outline" className="min-h-11 shrink-0">
                <a href="#video-evidence">Videos</a>
            </Button>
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
    const [videoPending, setVideoPending] = useState(false);
    const pendingWork = uploadsPending || diagramOpen || videoPending;
    const [saveState, setSaveState] = useState('Not saved');
    const top = useRef<HTMLDivElement>(null);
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
    const live = form.watch();
    // Mounting a new step registers absent optional fields as undefined.
    // Compare the serializable values before warning or scheduling another save.
    const dirty =
        newerEdits ||
        (form.formState.isDirty &&
            JSON.stringify(live) !== JSON.stringify(form.formState.defaultValues));
    const recoveryKey = `inspecto-report-${id}`;
    useEffect(() => {
        let active = true;
        setLoading(true);
        setLoadError('');
        setNewerEdits(false);
        setPendingUploads(false);
        setVideoPending(false);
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
                if (data.report?.status === 'draft') setSaveState('Saved draft loaded');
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
        async (values: ReportFormValues, draft: boolean, automatic = false, transition = false) => {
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
                form.reset(values, { keepValues: !transition || changed, keepDirty: changed });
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
                } else if (!automatic && !transition) toast.success('Draft saved');
                return !changed;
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
            setReviewing(false);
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
                <ReportDocument inspectionId={inspection._id} report={inspection.report} />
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
    const flow = reportSteps(live, inspection.reportChecklist);
    const { active, index, steps, completed } = flow;
    const blocked = readOnly || saving || pendingWork || conflict || composing;
    const saveMessage = dirty && saveState.startsWith('Saved ') ? 'Unsaved changes' : saveState;
    const final = active.key === 'outcome';
    const moveToTop = () =>
        requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' }));
    async function go(destination: number) {
        if (
            blocked ||
            destination < 0 ||
            destination > steps.length ||
            (destination > index && active.issues.length)
        )
            return;
        const values = form.getValues();
        const progress = {
            current: steps[destination]?.key ?? 'outcome',
            completed:
                destination > index && !completed.includes(active.key) && !final
                    ? [...completed, active.key]
                    : completed,
        };
        const parsed = reportFormSchema.safeParse({
            ...values,
            content: { ...values.content, progress },
        });
        if (!parsed.success) {
            // Partially typed measurements and incomplete conditional fields can stay in memory on Back.
            if (destination <= flow.limit) {
                form.setValue('content.progress', progress, { shouldDirty: true });
                setSaveState('Unsaved changes · finish the incomplete fields to save');
                moveToTop();
            } else toast.error('Finish the highlighted fields to save this step.');
            return;
        }
        if (await save(parsed.data, true, false, true)) {
            setReviewing(destination === steps.length);
            moveToTop();
        }
    }
    function saveDraft() {
        void form.handleSubmit(
            (values) => save(values, true),
            () => {
                setSaveState('Finish the highlighted fields to save your draft.');
                toast.error('Some fields are incomplete. Your edits are still here.');
            },
        )();
    }
    function addSection() {
        const key = crypto.randomUUID();
        sections.append(
            { id: key, title: 'Additional checks', findings: [] },
            { shouldFocus: false },
        );
        form.setValue(
            'content.progress',
            { current: 'section:' + key, completed },
            { shouldDirty: true },
        );
        moveToTop();
    }
    function removeSection(i: number) {
        sections.remove(i);
        form.setValue(
            'content.progress',
            {
                current: steps[index + 1]?.key ?? 'outcome',
                completed: completed.filter((key) => key !== active.key),
            },
            { shouldDirty: true },
        );
        moveToTop();
    }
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
                    {inspection.reportChecklist && (
                        <div className="mb-3 rounded-lg bg-muted p-3 text-sm">
                            <strong>
                                {inspection.inspectionType?.name} ·{' '}
                                {inspection.reportChecklist.sections.length} sections ·{' '}
                                {
                                    inspection.reportChecklist.sections
                                        .flatMap((section) => section.items)
                                        .filter((item) => item.required).length
                                }{' '}
                                required checks
                            </strong>
                            {inspection.reportChecklist.coverageNotes && (
                                <p className="whitespace-pre-line break-words">
                                    {inspection.reportChecklist.coverageNotes}
                                </p>
                            )}
                        </div>
                    )}
                    <p role="status" aria-live="polite">
                        {saveMessage}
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
                <div ref={top} className="scroll-mt-4" />
                {!reviewing && <ReportStepBar flow={flow} disabled={blocked} go={go} />}
                <form
                    noValidate
                    onSubmit={(event) => event.preventDefault()}
                    onCompositionStart={() => setComposing(true)}
                    onCompositionEnd={() => setComposing(false)}
                    className="flex min-w-0 flex-col gap-5"
                >
                    {!reviewing ? (
                        <>
                            <fieldset
                                disabled={readOnly || saveMode === 'manual' || conflict}
                                className="flex min-w-0 flex-col gap-5"
                            >
                                {active.key === 'details' && (
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Inspection details</CardTitle>
                                        </CardHeader>
                                        <CardContent className="grid gap-4 sm:grid-cols-2">
                                            <ReportTextField
                                                name="mileage"
                                                label="Odometer reading (miles, required)"
                                            />
                                            <ReportSelect
                                                name="fuelLevel"
                                                label="Fuel level (required)"
                                                options={[
                                                    ['empty', 'Empty'],
                                                    ['quarter', 'Quarter'],
                                                    ['half', 'Half'],
                                                    ['threequarters', 'Three quarters'],
                                                    ['full', 'Full'],
                                                ]}
                                            />
                                        </CardContent>
                                    </Card>
                                )}
                                {active.key === 'diagrams' && (
                                    <>
                                        <ReportJumpBar />
                                        <p className="text-sm text-muted-foreground">
                                            Mark the areas you inspected. Unrecorded areas stay
                                            blank.
                                        </p>
                                        {diagramTemplates.map((template) => (
                                            <DiagramEditor
                                                key={template.kind}
                                                template={template}
                                                disabled={readOnly || saving || conflict}
                                                pending={uploadsPending || videoPending}
                                                onEditing={setDiagramOpen}
                                                onPhoto={(part, mode) =>
                                                    evidence.current?.open(
                                                        { kind: template.kind, part },
                                                        mode,
                                                    )
                                                }
                                            />
                                        ))}
                                    </>
                                )}
                                {active.section !== undefined &&
                                    live.content.sections[active.section].id ===
                                        'section-tires' && (
                                        <TyreYearTable
                                            disabled={readOnly || saving || conflict}
                                            pending={uploadsPending || videoPending}
                                            onPhoto={(part, mode) =>
                                                evidence.current?.open(
                                                    { kind: 'tyres', part },
                                                    mode,
                                                )
                                            }
                                            onEditing={setDiagramOpen}
                                        />
                                    )}
                                {active.section !== undefined && (
                                    <ReportSectionEditor
                                        key={active.key}
                                        index={active.section}
                                        requiredIds={inspection.reportChecklist?.sections.flatMap(
                                            (section) =>
                                                section.items
                                                    .filter((item) => item.required)
                                                    .map((item) => item.id),
                                        )}
                                        onPhotoAction={
                                            uploadsPending || videoPending
                                                ? undefined
                                                : (id, mode) =>
                                                      evidence.current?.open(
                                                          { kind: 'finding', id },
                                                          mode,
                                                      )
                                        }
                                        remove={() => removeSection(active.section!)}
                                    />
                                )}
                                {final && (
                                    <>
                                        <ReportSelect
                                            name="passedInspection"
                                            label="Overall assessment (required)"
                                            options={[
                                                ['true', 'Passed'],
                                                ['false', 'Failed'],
                                            ]}
                                        />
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
                                        <Button
                                            type="button"
                                            variant="outline"
                                            disabled={blocked || sections.fields.length >= 30}
                                            onClick={addSection}
                                        >
                                            Add section
                                        </Button>
                                    </>
                                )}
                                <ReportEvidenceEditor
                                    ref={evidence}
                                    checklist={inspection.reportChecklist}
                                    onPendingChange={setPendingUploads}
                                />
                                <ReportVideoEditor
                                    key={inspection._id}
                                    inspectionId={inspection._id}
                                    busy={pendingWork || saving}
                                    onBusy={setVideoPending}
                                />
                            </fieldset>
                            {active.issues.length > 0 && (
                                <details
                                    id="step-issues"
                                    key={active.key}
                                    open={active.issues.length <= 2}
                                    className="scroll-mt-20 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
                                >
                                    <summary className="cursor-pointer font-semibold">
                                        Complete before continuing ({active.issues.length})
                                    </summary>
                                    <ul className="mt-2 list-disc space-y-1 pl-5">
                                        {active.issues.map((issue, i) => (
                                            <li key={i}>
                                                {issue.target ? (
                                                    <a
                                                        className="underline"
                                                        href={`#${issue.target}`}
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            const element = document.getElementById(
                                                                issue.target!,
                                                            );
                                                            if (element) revealField(element);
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
                                </details>
                            )}
                            <div
                                data-report-footer
                                className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t bg-background pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] [&_button]:min-h-11 [&_button]:px-2"
                            >
                                <p
                                    role="status"
                                    className="flex basis-full flex-wrap justify-between gap-1 text-xs"
                                >
                                    {pendingWork ? (
                                        uploadsPending ? (
                                            <a href="#photo-evidence" className="underline">
                                                Finish photo work to continue
                                            </a>
                                        ) : (
                                            'Finish evidence or close the editor to continue'
                                        )
                                    ) : (
                                        saveMessage
                                    )}
                                    {active.issues.length > 0 && !pendingWork && (
                                        <a
                                            href="#step-issues"
                                            onClick={() =>
                                                document
                                                    .getElementById('step-issues')
                                                    ?.setAttribute('open', '')
                                            }
                                            className="font-medium underline"
                                        >
                                            View missing fields ({active.issues.length})
                                        </a>
                                    )}
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={blocked || index === 0}
                                    onClick={() => go(index - 1)}
                                >
                                    Previous
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={blocked}
                                    onClick={saveDraft}
                                >
                                    Save draft
                                </Button>
                                <Button
                                    type="button"
                                    className="ml-auto"
                                    disabled={blocked || !!active.issues.length}
                                    onClick={() => go(index + 1)}
                                >
                                    {final ? 'Review report' : 'Next'}
                                </Button>
                            </div>
                        </>
                    ) : (
                        <Card>
                            <CardHeader>
                                <CardTitle>Review before submitting</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ReportDocument
                                    inspectionId={inspection._id}
                                    report={{
                                        ...form.getValues(),
                                        status: ReportStatus.DRAFT,
                                        version: version.current,
                                    }}
                                />
                            </CardContent>
                            <CardFooter className="flex flex-wrap gap-3">
                                <Button
                                    type="button"
                                    disabled={blocked}
                                    variant="outline"
                                    onClick={() => {
                                        setReviewing(false);
                                        moveToTop();
                                    }}
                                >
                                    Continue editing
                                </Button>
                                <Button
                                    type="button"
                                    disabled={blocked || steps.some((step) => step.issues.length)}
                                    onClick={() =>
                                        void form.handleSubmit((values) => save(values, false))()
                                    }
                                >
                                    Confirm submission
                                </Button>
                            </CardFooter>
                        </Card>
                    )}
                </form>
            </FormProvider>
        </div>
    );
}
