import { Fragment, useEffect, useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Camera, Paperclip, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import {
    diagramScene,
    tyresTemplate,
    type DiagramMark,
    type DiagramTemplate,
    type DiagramScene,
} from '@/features/inspection/diagram-template';
import { VehicleDiagram } from '@/components/reports/VehicleDiagram';
import { PartPhotos } from './PartPhotos';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import type { TyreReadings } from '@/features/inspection/tyres-template';
import { tyreYearSchema } from '@/features/inspection/report-tyres';
import { reportFormSchema, type ReportFormValues } from '@/features/inspection/report-form';
import type { ReportPhoto } from '@/features/inspection/report-content';

function toggle<T>(values: T[], value: T) {
    return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

type Part = DiagramMark['part'];
type Issue = DiagramMark['issues'][number];
interface MarkDraft extends TyreReadings {
    part: Part;
    condition: DiagramMark['condition'];
    issues: Issue[];
    photoIds: string[];
    note: string;
}

// Phone keyboards may use a decimal comma. Keep blank readings distinct from zero.
function parseReading(raw: string) {
    const text = raw.trim().replace(',', '.');
    if (!text) return undefined;
    return /^(?:\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN;
}

interface PartProps {
    template: DiagramTemplate;
    palette: DiagramScene['palette'];
    part: Part;
    mark?: DiagramMark;
    photos: ReportPhoto[];
    onClose: () => void;
    onCommit: (mark?: MarkDraft, files?: File[]) => void;
    restoreFocus: () => void;
}

function PartSheet({
    template,
    palette,
    part,
    mark,
    photos,
    onClose,
    onCommit,
    restoreFocus,
}: PartProps) {
    // A phone keyboard can shrink the visual viewport without changing CSS viewport units.
    const [sheetNode, setSheetNode] = useState<HTMLDivElement | null>(null);
    useEffect(() => {
        const viewport = window.visualViewport;
        const node = sheetNode;
        if (!viewport || !node) return;
        const fitSheet = () => {
            const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
            node.style.bottom = `${inset}px`;
            node.style.maxHeight = `${Math.floor(viewport.height * 0.94)}px`;
        };
        fitSheet();
        viewport.addEventListener('resize', fitSheet);
        viewport.addEventListener('scroll', fitSheet);
        return () => {
            viewport.removeEventListener('resize', fitSheet);
            viewport.removeEventListener('scroll', fitSheet);
        };
    }, [sheetNode]);
    const [condition, setCondition] = useState(mark?.condition);
    const [issues, setIssues] = useState<Issue[]>(mark?.issues ?? []);
    const [note, setNote] = useState(mark?.note ?? '');
    const [files, setFiles] = useState<File[]>([]);
    const [photoIds, setPhotoIds] = useState(mark?.photoIds ?? []);
    const showReadings = template.kind === 'tyres' && part !== 'rims';
    const [depth, setDepth] = useState(
        mark && 'treadDepthMm' in mark ? String(mark.treadDepthMm ?? '') : '',
    );
    const [pressure, setPressure] = useState(
        mark && 'pressurePsi' in mark ? String(mark.pressurePsi ?? '') : '',
    );
    const [year, setYear] = useState(
        mark && 'manufactureYear' in mark ? String(mark.manufactureYear ?? '') : '',
    );
    const manufactureYear = year === '' ? null : Number(year);
    const invalidYear =
        manufactureYear !== null &&
        (!/^\d{4}$/.test(year) || !tyreYearSchema.safeParse(manufactureYear).success);
    const treadDepthMm = parseReading(depth);
    const pressurePsi = parseReading(pressure);
    const invalidDepth = treadDepthMm !== undefined && !Number.isFinite(treadDepthMm);
    const invalidPressure = pressurePsi !== undefined && !Number.isFinite(pressurePsi);
    return (
        <Sheet
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <SheetContent
                ref={setSheetNode}
                side="bottom"
                onInteractOutside={(event) => {
                    if (files.length) event.preventDefault();
                }}
                className="mx-auto flex max-h-[94dvh] max-w-2xl flex-col gap-3 overflow-hidden rounded-t-2xl p-3 sm:p-5"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    restoreFocus();
                }}
            >
                <SheetHeader className="shrink-0 pr-8 text-left">
                    <SheetTitle>
                        {template.parts.find((item) => item.id === part)?.label}
                    </SheetTitle>
                    <SheetDescription className="sr-only">
                        Record condition, issues and photos.
                    </SheetDescription>
                </SheetHeader>
                <div className="min-h-0 min-w-0 space-y-4 overflow-y-auto overscroll-contain px-1 pb-2 [scrollbar-width:thin] [color-scheme:light] dark:[color-scheme:dark]">
                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold">Condition (required)</legend>
                        <div className="grid grid-cols-2 gap-2">
                            {template.conditions.map((value) => (
                                <label
                                    key={value}
                                    className={`flex min-h-11 cursor-pointer items-center gap-1 rounded-lg border p-1 text-xs sm:gap-2 sm:p-2 sm:text-sm ${condition === value ? 'border-primary bg-muted' : ''}`}
                                >
                                    <input
                                        type="radio"
                                        name="panel-condition"
                                        value={value}
                                        checked={condition === value}
                                        onChange={() => setCondition(value)}
                                    />
                                    <span
                                        className="size-4 shrink-0 rounded border border-black/20"
                                        style={{ backgroundColor: palette[value].fill }}
                                    />
                                    {palette[value].label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    {showReadings && (
                        <fieldset>
                            <legend className="mb-2 text-sm font-semibold">
                                Measurements (optional)
                            </legend>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                <label className="min-w-0 space-y-1 text-sm">
                                    <span>Tread depth (mm)</span>
                                    <Input
                                        name="treadDepthMm"
                                        inputMode="decimal"
                                        className="h-11"
                                        value={depth}
                                        aria-invalid={invalidDepth}
                                        onChange={(e) => setDepth(e.target.value)}
                                    />
                                </label>
                                <label className="min-w-0 space-y-1 text-sm">
                                    <span>Pressure (PSI)</span>
                                    <Input
                                        name="pressurePsi"
                                        inputMode="decimal"
                                        className="h-11"
                                        value={pressure}
                                        aria-invalid={invalidPressure}
                                        onChange={(e) => setPressure(e.target.value)}
                                    />
                                </label>
                                <label className="col-span-2 min-w-0 space-y-1 text-sm sm:col-span-1">
                                    <span>Manufacture year</span>
                                    <Input
                                        name="manufactureYear"
                                        inputMode="numeric"
                                        placeholder="YYYY"
                                        autoComplete="off"
                                        className="h-11"
                                        value={year}
                                        aria-invalid={invalidYear}
                                        aria-describedby={
                                            invalidYear ? 'tyre-year-error' : undefined
                                        }
                                        onChange={(e) => setYear(e.target.value)}
                                    />
                                </label>
                            </div>
                            {invalidYear && (
                                <p
                                    id="tyre-year-error"
                                    role="alert"
                                    className="mt-2 text-sm text-destructive"
                                >
                                    Enter a four-digit year from 1900 to{' '}
                                    {new Date().getUTCFullYear()} or leave it blank.
                                </p>
                            )}
                            {(invalidDepth || invalidPressure) && (
                                <p role="alert" className="mt-2 text-sm text-destructive">
                                    Enter a number of zero or more, or leave the reading blank.
                                </p>
                            )}
                        </fieldset>
                    )}
                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold">Problems observed</legend>
                        <div className="flex flex-wrap gap-2">
                            {template.issues(part).map((issue) => (
                                <Button
                                    key={issue}
                                    type="button"
                                    className="min-h-11 rounded-full"
                                    variant={issues.includes(issue) ? 'default' : 'outline'}
                                    aria-pressed={issues.includes(issue)}
                                    onClick={() => setIssues(toggle(issues, issue))}
                                >
                                    {issue}
                                </Button>
                            ))}
                        </div>
                    </fieldset>
                    <label className="block space-y-2 text-sm font-semibold">
                        <span>
                            {template.kind === 'engine' ? 'Observation note' : 'Damage note'}
                        </span>
                        <Textarea
                            className="font-normal"
                            maxLength={2000}
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                        />
                    </label>
                    <PartPhotos
                        photos={photos}
                        selected={photoIds}
                        toggle={(id) => setPhotoIds(toggle(photoIds, id))}
                        files={files}
                        change={setFiles}
                    />
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1 border-t pt-2 pb-[env(safe-area-inset-bottom)] [&_button]:min-h-11 [&_button]:px-2">
                    {mark && (
                        <Button
                            type="button"
                            className="mr-auto text-destructive"
                            variant="ghost"
                            onClick={() => onCommit()}
                        >
                            Clear {template.noun}
                        </Button>
                    )}
                    <Button type="button" variant="outline" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        disabled={!condition || invalidDepth || invalidPressure || invalidYear}
                        onClick={() =>
                            condition &&
                            onCommit(
                                {
                                    part,
                                    condition,
                                    issues,
                                    note: note.trim(),
                                    photoIds,
                                    ...(showReadings
                                        ? { treadDepthMm, pressurePsi, manufactureYear }
                                        : {}),
                                },
                                files,
                            )
                        }
                    >
                        Save {template.noun}
                    </Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}

type EditingProps = {
    onPhoto: (part: Part, mode: 'camera' | 'attach' | File[]) => void;
    disabled: boolean;
    pending: boolean;
    onEditing: (editing: boolean) => void;
};

function useDiagramEditor(
    template: DiagramTemplate,
    { disabled, pending, onEditing, onPhoto }: EditingProps,
) {
    const { control, setValue } = useFormContext<ReportFormValues>();
    const marks = useWatch({ control, name: `content.${template.kind}` as const })?.marks ?? [];
    const photos = useWatch({ control, name: 'content.photos' }) ?? [];
    const [selected, setSelected] = useState<Part>();
    const trigger = useRef<Element | null>(null);
    const scene = diagramScene(template, marks);
    const { palette } = scene;
    const locked = disabled || pending;
    function open(part: Part) {
        if (locked) return;
        trigger.current = document.activeElement;
        setSelected(part);
        onEditing(true);
    }
    function close() {
        setSelected(undefined);
        onEditing(false);
    }
    function commit(mark?: MarkDraft, files?: File[]) {
        if (locked) return;
        const updated: (DiagramMark | MarkDraft)[] = marks.filter((item) => item.part !== selected);
        if (mark) updated.push(mark);
        const parsed = reportFormSchema.shape.content.shape[template.kind].safeParse({
            template: template.version,
            marks: updated,
        });
        if (!parsed.success || !parsed.data) {
            toast.error(`Check the ${template.noun} details and try again.`);
            return;
        }
        setValue(`content.${template.kind}`, parsed.data, { shouldDirty: true });
        if (mark && files?.length) onPhoto(mark.part, files);
        close();
        const label = template.parts.find((part) => part.id === selected)?.label;
        toast.success(
            mark ? `${label} added to draft` : `${label} cleared. Photos remain in evidence.`,
        );
    }
    const sheet = selected && (
        <PartSheet
            template={template}
            palette={palette}
            part={selected}
            mark={marks.find((mark) => mark.part === selected)}
            photos={photos}
            onCommit={commit}
            onClose={close}
            restoreFocus={() => {
                const element = trigger.current;
                if (
                    element?.isConnected &&
                    (element instanceof HTMLElement || element instanceof SVGElement)
                )
                    element.focus({ preventScroll: true });
                else
                    document
                        .querySelector<SVGElement>(`#${template.id} [data-part="${selected}"]`)
                        ?.focus({ preventScroll: true });
            }}
        />
    );
    return { scene, marks, photos, locked, open, sheet };
}

function PartPhotoActions({
    part,
    disabled,
    onPhoto,
}: Pick<EditingProps, 'disabled' | 'onPhoto'> & { part: { id: Part; label: string } }) {
    return (
        <div className="flex flex-wrap gap-2">
            <Button
                type="button"
                size="sm"
                className="min-h-11"
                variant="outline"
                disabled={disabled}
                aria-label={`Take photo for ${part.label}`}
                onClick={() => onPhoto(part.id, 'camera')}
            >
                <Camera />
                Take photo
            </Button>
            <Button
                type="button"
                size="sm"
                className="min-h-11"
                variant="outline"
                disabled={disabled}
                aria-label={`Attach photos for ${part.label}`}
                onClick={() => onPhoto(part.id, 'attach')}
            >
                <Paperclip />
                Attach photos
            </Button>
        </div>
    );
}

export function TyreYearTable(props: EditingProps) {
    const { scene, photos, locked, open, sheet } = useDiagramEditor(tyresTemplate, props);
    return (
        <Card className="min-w-0 p-4">
            <table className="w-full text-left text-sm">
                <caption className="pb-2 text-left text-base font-semibold">
                    Tyre manufacture years
                </caption>
                <thead>
                    <tr className="text-muted-foreground">
                        <th scope="col">Position</th>
                        <th scope="col" className="text-right">
                            Manufacture year
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {scene.parts
                        .filter((part) => part.id !== 'rims')
                        .map(({ id, label, mark }) => {
                            const year =
                                mark && 'manufactureYear' in mark ? mark.manufactureYear : null;
                            return (
                                <Fragment key={id}>
                                    <tr className="border-t">
                                        <th scope="row" className="font-medium">
                                            {label}
                                        </th>
                                        <td className="text-right">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                className="min-h-11 tabular-nums"
                                                disabled={locked}
                                                aria-label={`Manufacture year for ${label}: ${year ?? 'Add'}`}
                                                onClick={() => open(id)}
                                            >
                                                {year ?? 'Add'} <Pencil aria-hidden />
                                            </Button>
                                        </td>
                                    </tr>
                                    {mark && (
                                        <tr>
                                            <td colSpan={2} className="pb-2">
                                                <PartPhotoActions
                                                    part={{ id, label }}
                                                    disabled={locked || photos.length >= 100}
                                                    onPhoto={props.onPhoto}
                                                />
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                </tbody>
            </table>
            {sheet}
        </Card>
    );
}

export function DiagramEditor({
    template,
    onPhoto,
    ...props
}: EditingProps & {
    template: DiagramTemplate;
}) {
    const { scene, marks, photos, locked, open, sheet } = useDiagramEditor(template, {
        ...props,
        onPhoto,
    });
    const { rows } = scene;
    const { pending } = props;
    return (
        <Card id={template.id} className="min-w-0 scroll-mt-4">
            <CardHeader className="p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>{template.title}</CardTitle>
                    <span
                        role="status"
                        className="rounded-full bg-muted px-3 py-1 text-xs font-medium"
                    >
                        {marks.length} / {template.parts.length} recorded
                    </span>
                </div>
                <p className="text-sm text-muted-foreground">
                    Tap {template.kind === 'cabin' ? 'an' : 'a'} {template.noun} or choose its name
                    below.{' '}
                    {'description' in template
                        ? template.description
                        : 'Left and right follow the vehicle facing forward.'}
                </p>
                {pending && (
                    <a className="text-sm underline" href="#photo-evidence">
                        Finish pending photo work to edit {template.noun}s
                    </a>
                )}
            </CardHeader>
            <CardContent className="grid min-w-0 gap-5 p-4 pt-0 sm:p-6 sm:pt-0 lg:grid-cols-2">
                <div className="min-w-0 space-y-4">
                    <VehicleDiagram scene={scene} onSelect={locked ? undefined : open} />
                    <select
                        value=""
                        disabled={locked}
                        aria-label={template.picker}
                        className="h-11 w-full min-w-0 rounded-md border bg-background px-2 text-sm"
                        onChange={(event) => {
                            const part = template.parts.find(
                                (item) => item.id === event.target.value,
                            );
                            if (part) open(part.id);
                        }}
                    >
                        <option disabled value="">
                            {template.picker}…
                        </option>
                        {template.parts.map((part) => (
                            <option key={part.id} value={part.id}>
                                {part.label}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="min-w-0 space-y-3">
                    <h3 className="font-semibold">Recorded {template.noun}s</h3>
                    {!rows.length && (
                        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                            No {template.noun}s recorded yet. Select{' '}
                            {template.kind === 'cabin' ? 'an' : 'a'} {template.noun} to add its
                            condition, notes and evidence.
                        </p>
                    )}
                    <ol className="space-y-3">
                        {rows.map(({ part, mark, readings }) => (
                            <li
                                key={part.id}
                                className="space-y-2 rounded-lg border p-3 text-sm"
                                data-recorded-part={part.id}
                                data-recorded-component={
                                    template.kind === 'engine' ? part.id : undefined
                                }
                                data-recorded-panel={
                                    template.kind === 'exterior' ? part.id : undefined
                                }
                                data-recorded-tyre={template.kind === 'tyres' ? part.id : undefined}
                            >
                                <div className="flex items-center gap-2">
                                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 font-semibold text-white">
                                        {part.number}
                                    </span>
                                    <strong className="flex-1">{part.label}</strong>
                                    <Button
                                        disabled={locked}
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => open(part.id)}
                                        aria-label={`Edit ${part.label}`}
                                    >
                                        <Pencil />
                                    </Button>
                                </div>
                                <p>
                                    <span
                                        className="mr-2 inline-block size-3 rounded border border-black/20"
                                        style={{ backgroundColor: part.fill }}
                                    />
                                    {[part.condition, ...mark.issues].join(' · ')}
                                </p>
                                {readings && <p className="font-medium tabular-nums">{readings}</p>}
                                {mark.note && (
                                    <p className="whitespace-pre-wrap break-words">{mark.note}</p>
                                )}
                                {mark.photoIds.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {photos.map(
                                            (photo, i) =>
                                                mark.photoIds.includes(photo.id) && (
                                                    <a
                                                        key={photo.id}
                                                        className="underline"
                                                        href={`#evidence-${photo.id}`}
                                                    >
                                                        Photo {i + 1}
                                                    </a>
                                                ),
                                        )}
                                    </div>
                                )}
                                <PartPhotoActions
                                    part={part}
                                    disabled={locked || photos.length >= 100}
                                    onPhoto={onPhoto}
                                />
                            </li>
                        ))}
                    </ol>
                </div>
            </CardContent>
            {sheet}
        </Card>
    );
}
