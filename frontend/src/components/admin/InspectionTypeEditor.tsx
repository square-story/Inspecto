import { rupees } from '@/features/inspectionType/price';
import { useEffect, useRef, useState } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    ClipboardCheck,
    Camera,
    ListChecks,
    Tag,
} from 'lucide-react';
import { PackagePreview, type PackageDetails } from '@/components/InspectionTypeCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ChecklistEditor } from '@/components/inspector/ChecklistEditor';
import { PhotoGuide } from './PhotoGuide';
import {
    packageSchema,
    photoRequirements,
    type ReportChecklist,
} from '@/features/inspection/package-schema';
import { defaultChecklist } from '@/features/inspection/report-checklist';
import type { InspectionType } from '@/features/inspectionType/inspectionTypeSlice';

const steps = [
    { label: 'Details', icon: Tag },
    { label: 'Checklist', icon: ListChecks },
    { label: 'Photos', icon: Camera },
    { label: 'Review', icon: ClipboardCheck },
];

type Setup = PackageDetails & { reportChecklist: ReportChecklist };
type Props = {
    source?: InspectionType;
    copy?: boolean;
    onClose: () => void;
    onSave: (type: PackageDetails) => Promise<void>;
};
function initial(source?: InspectionType, copy?: boolean): Setup {
    return {
        name: copy ? `${source?.name} copy` : (source?.name ?? ''),
        price: source?.price ?? 50,
        platformFee: source?.platformFee ?? 50,
        duration: source?.duration ?? '',
        features: source?.features ?? [],
        isActive: !copy && !!source?.isActive,
        reportChecklist: source?.reportChecklist ?? defaultChecklist(),
    };
}
function problems(data: Setup) {
    const { price, platformFee, features, name, duration, reportChecklist: checklist } = data;
    const issues = ['', '', '', ''];
    if (name.trim().length < 2 || name.trim().length > 80)
        issues[0] = 'Enter a name with 2 to 80 characters.';
    else if (
        !packageSchema.shape.price.safeParse(price).success ||
        !packageSchema.shape.platformFee.safeParse(platformFee).success
    )
        issues[0] = 'Each fee must be ₹50 to ₹700 with up to two decimal places.';
    else if (duration.trim().length < 2)
        issues[0] = 'Enter the estimated duration, such as 45–60 min.';
    else if (!packageSchema.shape.features.safeParse(features).success)
        issues[0] = 'Add 1 to 50 highlights, up to 200 characters each.';
    const incomplete = checklist.sections.find(
        (s) => !s.title.trim() || s.items.some((i) => !i.title.trim()),
    );
    if (incomplete)
        issues[1] = `Complete the names in section ${checklist.sections.indexOf(incomplete) + 1}.`;
    const views = checklist.suggestedPhotos.map((v) => v.trim().toLowerCase());
    if (
        !Number.isInteger(checklist.minimumPhotos ?? 1) ||
        (checklist.minimumPhotos ?? 1) < 1 ||
        (checklist.minimumPhotos ?? 1) > 100
    )
        issues[2] = 'Choose a minimum of 1 to 100 photos.';
    else if (views.includes('') || new Set(views).size !== views.length)
        issues[2] = 'Give every photo view a unique name.';
    return issues;
}
export function InspectionTypeEditor({ source, copy, onClose, onSave }: Props) {
    const [start] = useState(() => initial(source, copy));
    const [draft, setDraft] = useState(start);
    const [features, setFeatures] = useState(start.features.join('\n'));
    const [step, setStep] = useState(0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const top = useRef<HTMLHeadingElement>(null);
    const editing = source && !copy;
    const dirty = draft !== start;
    const checklist = draft.reportChecklist;
    const checks = checklist.sections.flatMap((s) => s.items);
    const required = checks.filter((i) => i.required).length;
    const { minimum } = photoRequirements(checklist, []);
    const issues = problems(draft);
    const first = issues.findIndex(Boolean);
    const valid = first < 0;
    const fields = {
        value: checklist,
        onChange: (reportChecklist: ReportChecklist) => patch({ reportChecklist }),
    };
    function patch(change: Partial<Setup>) {
        setDraft((d) => ({ ...d, ...change }));
        setError('');
    }
    function go(i: number) {
        setStep(i);
        requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' }));
    }
    useEffect(() => {
        if (!dirty || saving) return;
        const warn = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty, saving]);
    async function save() {
        if (!valid || saving || step !== 3) return;
        const parsed = packageSchema.safeParse(draft);
        if (!parsed.success) {
            setError(parsed.error.issues[0].message);
            return;
        }
        if (editing && checklist === start.reportChecklist) delete parsed.data.reportChecklist;
        setSaving(true);
        try {
            await onSave(parsed.data);
        } catch (reason) {
            setError(
                typeof reason === 'string'
                    ? reason
                    : 'Unable to save. Check your connection and try again.',
            );
            setSaving(false);
        }
    }
    const feeNotice = editing &&
        (start.price !== draft.price || start.platformFee !== draft.platformFee) && (
            <Alert>
                <AlertDescription>
                    Unsettled bookings use the current fees for payout. To keep existing fees,
                    duplicate this type and change the copy.
                </AlertDescription>
            </Alert>
        );
    const preview = (
        <Card className="min-w-0 self-start">
            <CardHeader>
                <CardTitle>Customer preview</CardTitle>
                <CardDescription>What customers see when booking</CardDescription>
            </CardHeader>
            <CardContent>
                <PackagePreview type={draft} />
            </CardContent>
        </Card>
    );
    return (
        <div className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 ref={top} className="scroll-mt-6 text-2xl font-bold tracking-tight">
                    {editing
                        ? 'Edit inspection type'
                        : copy
                          ? 'Duplicate inspection type'
                          : 'New inspection type'}
                </h1>
                <Button
                    variant="outline"
                    disabled={saving}
                    onClick={() => {
                        if (!dirty || window.confirm('Discard unsaved changes?')) onClose();
                    }}
                >
                    Cancel
                </Button>
            </div>
            <nav
                aria-label="Inspection type setup"
                className="grid grid-cols-2 gap-2 md:grid-cols-4"
            >
                {steps.map(({ label, icon: Icon }, i) => (
                    <Button
                        key={label}
                        type="button"
                        variant={i === step ? 'default' : 'outline'}
                        aria-current={step === i ? 'step' : undefined}
                        disabled={saving || (!valid && i > first)}
                        onClick={() => go(i)}
                    >
                        <Icon data-icon="inline-start" />
                        {i + 1}. {label}
                    </Button>
                ))}
            </nav>
            <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4">
                {step === 0 && (
                    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                        <Card className="min-w-0">
                            <CardHeader>
                                <CardTitle>Package details</CardTitle>
                                <CardDescription>
                                    {editing
                                        ? 'Update terms for this inspection type.'
                                        : 'New packages start inactive. You can make them available at review.'}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4">
                                <Label htmlFor="type-name">Inspection name</Label>
                                <Input
                                    id="type-name"
                                    value={draft.name}
                                    maxLength={80}
                                    placeholder="Pre-purchase inspection"
                                    readOnly={!!editing}
                                    onChange={(e) => patch({ name: e.target.value })}
                                />
                                {editing && (
                                    <p className="text-xs text-muted-foreground">
                                        Duplicate this type to give it a different name.
                                    </p>
                                )}
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {(['price', 'platformFee'] as const).map((field) => (
                                        <div key={field} className="flex flex-col gap-2">
                                            <Label htmlFor={field}>
                                                {field === 'price'
                                                    ? 'Inspector fee'
                                                    : 'Platform fee'}{' '}
                                                (₹)
                                            </Label>
                                            <Input
                                                id={field}
                                                type="number"
                                                min={50}
                                                max={700}
                                                step="0.01"
                                                value={draft[field] || ''}
                                                onChange={(e) =>
                                                    patch({ [field]: Number(e.target.value) })
                                                }
                                            />
                                        </div>
                                    ))}
                                </div>
                                {feeNotice}
                                <Label htmlFor="duration">Estimated duration</Label>
                                <Input
                                    id="duration"
                                    value={draft.duration}
                                    maxLength={80}
                                    placeholder="45–60 min"
                                    onChange={(e) => patch({ duration: e.target.value })}
                                />
                                <div className="flex flex-wrap gap-2">
                                    {['30 min', '45–60 min', '60–90 min', '90–120 min'].map((t) => (
                                        <Button
                                            key={t}
                                            variant="outline"
                                            size="sm"
                                            type="button"
                                            onClick={() => patch({ duration: t })}
                                        >
                                            {t}
                                        </Button>
                                    ))}
                                </div>
                                <Label htmlFor="features">Customer highlights · one per line</Label>
                                <Textarea
                                    id="features"
                                    rows={4}
                                    placeholder={
                                        'Paint and body condition\nRoad test\nPhoto report'
                                    }
                                    value={features}
                                    onChange={(e) => {
                                        setFeatures(e.target.value);
                                        patch({
                                            features: e.target.value
                                                .split('\n')
                                                .map((v) => v.trim())
                                                .filter(Boolean),
                                        });
                                    }}
                                />
                                <Label htmlFor="coverage-notes">
                                    Scope and exclusions (optional)
                                </Label>
                                <Textarea
                                    id="coverage-notes"
                                    maxLength={1000}
                                    placeholder="Explain limits or special requirements to customers and inspectors."
                                    value={checklist.coverageNotes ?? ''}
                                    onChange={(e) =>
                                        fields.onChange({
                                            ...checklist,
                                            coverageNotes: e.target.value,
                                        })
                                    }
                                />
                            </CardContent>
                        </Card>
                        {preview}
                    </div>
                )}
                {step === 1 && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Inspector checklist</CardTitle>
                            <CardDescription>
                                Section order sets the inspector’s reporting steps. Only future
                                bookings use these changes.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ChecklistEditor {...fields} />
                        </CardContent>
                    </Card>
                )}
                {step === 2 && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Photo requirements</CardTitle>
                            <CardDescription>
                                Set the evidence the inspector must provide before publication.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <PhotoGuide {...fields} />
                        </CardContent>
                    </Card>
                )}
                {step === 3 && (
                    <div className="grid min-w-0 gap-4 lg:grid-cols-2 [overflow-wrap:anywhere]">
                        {preview}
                        <Card className="min-w-0">
                            <CardHeader>
                                <CardTitle>Inspector workflow</CardTitle>
                                <CardDescription>
                                    {checks.length} checks · {required} required ·{' '}
                                    {checks.length - required} optional
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4 text-sm">
                                {feeNotice}
                                <ol className="flex flex-col gap-2">
                                    {checklist.sections.map((s, i) => (
                                        <li
                                            key={s.id}
                                            className="flex justify-between gap-2 border-b pb-2"
                                        >
                                            <span className="min-w-0 break-words">
                                                {i + 1}. {s.title}
                                            </span>
                                            <span className="shrink-0 text-muted-foreground">
                                                {s.items.filter((item) => item.required).length}/
                                                {s.items.length} required
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                                <p>
                                    <strong>{minimum} photos minimum</strong>
                                    {!!checklist.requiredPhotos?.length &&
                                        ' · ' + checklist.requiredPhotos.join(', ')}
                                </p>
                                <div className="flex items-center justify-between gap-3">
                                    <Label htmlFor="active">Available for new bookings</Label>
                                    <Switch
                                        id="active"
                                        aria-label="Available for new bookings"
                                        checked={draft.isActive}
                                        onCheckedChange={(isActive) => patch({ isActive })}
                                    />
                                </div>
                                <p className="text-muted-foreground">
                                    {draft.isActive
                                        ? 'Customers can select this package after saving.'
                                        : 'Hidden from new bookings until activated.'}{' '}
                                    Existing bookings keep their checklist and photo rules.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </fieldset>
            <div className="sticky bottom-0 z-10 flex flex-col gap-2 border-t bg-background py-3">
                {error && (
                    <Alert variant="destructive">
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}
                {issues[step] && (
                    <p role="status" className="text-sm text-muted-foreground">
                        {issues[step]}
                    </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm">
                        <strong>{rupees(draft.price + draft.platformFee)}</strong> · {checks.length}{' '}
                        checks · {minimum}+ photos
                    </p>
                    <div className="flex gap-2">
                        {step > 0 && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={saving}
                                onClick={() => go(step - 1)}
                            >
                                <ArrowLeft data-icon="inline-start" />
                                Previous
                            </Button>
                        )}
                        {step < 3 ? (
                            <Button
                                type="button"
                                disabled={!!issues[step]}
                                onClick={() => go(step + 1)}
                            >
                                Next
                                <ArrowRight data-icon="inline-end" />
                            </Button>
                        ) : (
                            <Button type="button" disabled={!valid || saving} onClick={save}>
                                <Check data-icon="inline-start" />
                                {saving ? 'Saving…' : editing ? 'Save changes' : 'Create type'}
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
