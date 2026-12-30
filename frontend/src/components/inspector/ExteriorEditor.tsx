import { useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Camera, Paperclip, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { diagramScene, exteriorTemplate } from '@/features/inspection/diagram-template';
import { VehicleDiagram } from '@/components/reports/VehicleDiagram';
import { ReportPhotoImage } from '@/components/reports/ReportPhoto';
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
import {
    exteriorConditions,
    exteriorIssues,
    exteriorPalette,
    exteriorParts,
    exteriorRows,
    type ExteriorMark,
    type ExteriorPart,
} from '@/features/inspection/exterior-template';
import type { ReportFormValues } from '@/features/inspection/report-form';
import type { ReportPhoto } from '@/features/inspection/report-content';

function toggle<T>(values: T[], value: T) {
    return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

interface PanelProps {
    part: ExteriorPart;
    mark?: ExteriorMark;
    photos: ReportPhoto[];
    onClose: () => void;
    onCommit: (mark?: ExteriorMark) => void;
    restoreFocus: () => void;
}

function PanelSheet({ part, mark, photos, onClose, onCommit, restoreFocus }: PanelProps) {
    const [condition, setCondition] = useState(mark?.condition);
    const [issues, setIssues] = useState(mark?.issues ?? []);
    const [note, setNote] = useState(mark?.note ?? '');
    const [photoIds, setPhotoIds] = useState(mark?.photoIds ?? []);
    return (
        <Sheet
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <SheetContent
                side="bottom"
                className="mx-auto flex max-h-[92dvh] max-w-2xl flex-col gap-4 rounded-t-2xl p-4 sm:p-6"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    restoreFocus();
                }}
            >
                <SheetHeader className="pr-8 text-left">
                    <SheetTitle>{exteriorParts.find((item) => item.id === part)?.label}</SheetTitle>
                    <SheetDescription>
                        Save this panel to the draft, then take or attach new photos from its row.
                    </SheetDescription>
                </SheetHeader>
                <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-1 pb-2">
                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold">Condition (required)</legend>
                        <div className="grid gap-2 min-[400px]:grid-cols-2">
                            {exteriorConditions.map((value) => (
                                <label
                                    key={value}
                                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border p-2 text-sm ${condition === value ? 'border-primary bg-muted' : ''}`}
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
                                        style={{ backgroundColor: exteriorPalette[value].fill }}
                                    />
                                    {exteriorPalette[value].label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <fieldset>
                        <legend className="mb-2 text-sm font-semibold">Problems observed</legend>
                        <div className="flex flex-wrap gap-2">
                            {exteriorIssues.map((issue) => (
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
                        <span>Damage note</span>
                        <Textarea
                            className="font-normal"
                            maxLength={2000}
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder="Describe the location and extent of any damage."
                        />
                    </label>
                    {photos.length > 0 && (
                        <fieldset>
                            <legend className="mb-2 text-sm font-semibold">
                                Link existing photos ({photoIds.length})
                            </legend>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {photos.map((photo, index) => (
                                    <div
                                        key={photo.id}
                                        className="flex min-w-0 items-center gap-2 rounded-lg border p-2"
                                    >
                                        <div className="w-14 shrink-0 [&_img]:h-12 [&_img]:rounded [&_img]:object-cover">
                                            <ReportPhotoImage
                                                publicId={photo.publicId}
                                                caption={photo.caption}
                                            />
                                        </div>
                                        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
                                            <input
                                                type="checkbox"
                                                checked={photoIds.includes(photo.id)}
                                                onChange={() =>
                                                    setPhotoIds(toggle(photoIds, photo.id))
                                                }
                                            />
                                            <span className="min-w-0 break-words">
                                                Photo {index + 1} · {photo.caption || 'No caption'}
                                            </span>
                                        </label>
                                    </div>
                                ))}
                            </div>
                        </fieldset>
                    )}
                </div>
                <div className="flex flex-wrap justify-end gap-2 border-t pt-3 pb-[env(safe-area-inset-bottom)]">
                    {mark && (
                        <Button
                            type="button"
                            className="mr-auto text-destructive"
                            variant="ghost"
                            onClick={() => onCommit()}
                        >
                            Clear panel
                        </Button>
                    )}
                    <Button type="button" variant="outline" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        disabled={!condition}
                        onClick={() =>
                            condition &&
                            onCommit({ part, condition, issues, note: note.trim(), photoIds })
                        }
                    >
                        Save panel
                    </Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}

export function ExteriorEditor({
    disabled,
    pending,
    onEditing,
    onPhoto,
}: {
    disabled: boolean;
    pending: boolean;
    onEditing: (editing: boolean) => void;
    onPhoto: (part: ExteriorPart, mode: 'camera' | 'attach') => void;
}) {
    const { control, setValue } = useFormContext<ReportFormValues>();
    const marks = useWatch({ control, name: 'content.exterior' })?.marks ?? [];
    const photos = useWatch({ control, name: 'content.photos' }) ?? [];
    const [selected, setSelected] = useState<ExteriorPart>();
    const trigger = useRef<Element | null>(null);
    const rows = exteriorRows(marks);
    const locked = disabled || pending;
    function open(part: ExteriorPart) {
        if (locked) return;
        trigger.current = document.activeElement;
        setSelected(part);
        onEditing(true);
    }
    function close() {
        setSelected(undefined);
        onEditing(false);
    }
    function commit(mark?: ExteriorMark) {
        if (locked) return;
        const updated = marks.filter((item) => item.part !== selected);
        if (mark) updated.push(mark);
        setValue(
            'content.exterior',
            { template: 'exterior-v1', marks: updated },
            { shouldDirty: true },
        );
        close();
        toast.success(mark ? 'Panel added to draft' : 'Panel cleared. Photos remain in evidence.');
    }
    return (
        <Card id="exterior-condition" className="min-w-0 scroll-mt-4">
            <CardHeader className="p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>Exterior condition</CardTitle>
                    <span
                        role="status"
                        className="rounded-full bg-muted px-3 py-1 text-xs font-medium"
                    >
                        {marks.length} / {exteriorParts.length} recorded
                    </span>
                </div>
                <p className="text-sm text-muted-foreground">
                    Tap a panel or choose its name below. Left and right follow the vehicle facing
                    forward.
                </p>
                {pending && (
                    <a className="text-sm underline" href="#photo-evidence">
                        Finish pending photo work to edit panels
                    </a>
                )}
            </CardHeader>
            <CardContent className="grid min-w-0 gap-5 p-4 pt-0 sm:p-6 sm:pt-0 lg:grid-cols-2">
                <div className="min-w-0 space-y-4">
                    <VehicleDiagram
                        scene={diagramScene(exteriorTemplate, marks)}
                        onSelect={
                            locked
                                ? undefined
                                : (part) => {
                                      const panel = exteriorParts.find((item) => item.id === part);
                                      if (panel) open(panel.id);
                                  }
                        }
                    />
                    <select
                        value=""
                        disabled={locked}
                        aria-label="Choose an exterior panel"
                        className="h-11 w-full min-w-0 rounded-md border bg-background px-2 text-sm"
                        onChange={(event) => {
                            const part = exteriorParts.find(
                                (item) => item.id === event.target.value,
                            );
                            if (part) open(part.id);
                        }}
                    >
                        <option disabled value="">
                            Choose a panel…
                        </option>
                        {exteriorParts.map((part) => (
                            <option key={part.id} value={part.id}>
                                {part.label}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="min-w-0 space-y-3">
                    <h3 className="font-semibold">Recorded panels</h3>
                    {!rows.length && (
                        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                            No panels recorded yet. Select a panel to add its condition, notes and
                            evidence.
                        </p>
                    )}
                    <ol className="space-y-3">
                        {rows.map(({ part, mark, style }, index) => (
                            <li
                                key={part.id}
                                className="space-y-2 rounded-lg border p-3 text-sm"
                                data-recorded-panel={part.id}
                            >
                                <div className="flex items-center gap-2">
                                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 font-semibold text-white">
                                        {index + 1}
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
                                        style={{ backgroundColor: style.fill }}
                                    />
                                    {[style.label, ...mark.issues].join(' · ')}
                                </p>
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
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="min-h-11"
                                        variant="outline"
                                        disabled={locked || photos.length >= 100}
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
                                        disabled={locked || photos.length >= 100}
                                        aria-label={`Attach photos for ${part.label}`}
                                        onClick={() => onPhoto(part.id, 'attach')}
                                    >
                                        <Paperclip />
                                        Attach photos
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            </CardContent>
            {selected && (
                <PanelSheet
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
                                .querySelector<SVGElement>(
                                    `#exterior-condition [data-panel="${selected}"]`,
                                )
                                ?.focus({ preventScroll: true });
                    }}
                />
            )}
        </Card>
    );
}
