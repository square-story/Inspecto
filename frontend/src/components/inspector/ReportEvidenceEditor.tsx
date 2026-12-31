import { photoRequirements, type ReportChecklist } from '@/features/inspection/package-schema';
import {
    diagramKinds,
    type DiagramTemplate,
    type DiagramMark,
} from '@/features/inspection/diagram-template';
import { ReportCamera } from './ReportCamera';
import { Camera } from 'lucide-react';
import { PhotoAnnotator } from './PhotoAnnotator';
import { forwardRef, useEffect, useState, useRef, useImperativeHandle } from 'react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { uploadReportPhoto } from '@/features/inspection/report-upload';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ReportPhotoImage } from '@/components/reports/ReportPhoto';
import type { ReportFormValues } from '@/features/inspection/report-form';
import { ReportTextField, ReportSelect } from './ReportFields';

type EvidenceTarget =
    { kind: 'finding'; id: string } | { kind: DiagramTemplate['kind']; part: DiagramMark['part'] };
export interface ReportEvidenceHandle {
    open: (target: EvidenceTarget, mode: 'camera' | 'attach') => void;
}
interface UploadEntry {
    target?: EvidenceTarget;
    id: string;
    file: File;
    progress: number;
    error?: string;
}
export const ReportEvidenceEditor = forwardRef<
    ReportEvidenceHandle,
    { checklist?: ReportChecklist; onPendingChange: (pending: boolean) => void }
>(function ReportEvidenceEditor({ onPendingChange, checklist }, ref) {
    const { control, getValues, setValue } = useFormContext<ReportFormValues>();
    const photos = useFieldArray({ control, name: 'content.photos', keyName: 'fieldKey' });
    const values = useWatch({ control, name: 'content.photos' });
    const suggestedPhotos = checklist?.suggestedPhotos;
    const { minimum, missing } = checklist
        ? photoRequirements(checklist, values)
        : { minimum: 1, missing: [] };
    const [cameraOpen, setCameraOpen] = useState(false);
    const attach = useRef<HTMLInputElement>(null);
    const target = useRef<EvidenceTarget>();
    const [queue, setQueue] = useState<UploadEntry[]>([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [annotating, setAnnotating] = useState<string>();
    useImperativeHandle(
        ref,
        () => ({
            open: (destination, mode) => {
                if (busy || annotating || cameraOpen) return;
                target.current = destination;
                if (mode === 'camera') setCameraOpen(true);
                else attach.current?.click();
            },
        }),
        [busy, annotating, cameraOpen],
    );
    useEffect(
        () => onPendingChange(cameraOpen || busy || queue.length > 0 || !!annotating),
        [cameraOpen, busy, queue.length, annotating, onPendingChange],
    );
    async function upload(entries: UploadEntry[]) {
        setBusy(true);
        for (const entry of entries) {
            setQueue((current) =>
                current.map((item) =>
                    item.id === entry.id ? { ...item, error: undefined, progress: 0 } : item,
                ),
            );
            try {
                const publicId = await uploadReportPhoto(entry.file, (progress) =>
                    setQueue((current) =>
                        current.map((item) =>
                            item.id === entry.id ? { ...item, progress } : item,
                        ),
                    ),
                );
                photos.append(
                    {
                        id: entry.id,
                        publicId,
                        caption: entry.file.name,
                        category: 'overview',
                    },
                    { shouldFocus: false },
                );
                const destination = entry.target;
                if (destination && destination.kind !== 'finding') {
                    getValues(`content.${destination.kind}`)?.marks.forEach((mark, index) => {
                        if (mark.part === destination.part)
                            setValue(
                                `content.${destination.kind}.marks.${index}.photoIds`,
                                [...mark.photoIds, entry.id],
                                { shouldDirty: true },
                            );
                    });
                }
                if (destination?.kind === 'finding')
                    getValues('content.sections').forEach((section, sectionIndex) =>
                        section.findings.forEach((finding, findingIndex) => {
                            if (finding.id === destination.id)
                                setValue(
                                    `content.sections.${sectionIndex}.findings.${findingIndex}.photoIds`,
                                    [...finding.photoIds, entry.id],
                                    { shouldDirty: true },
                                );
                        }),
                    );
                setQueue((current) => current.filter((item) => item.id !== entry.id));
            } catch {
                setQueue((current) =>
                    current.map((item) =>
                        item.id === entry.id
                            ? { ...item, error: 'Upload failed. Retry or remove this file.' }
                            : item,
                    ),
                );
            }
        }
        setBusy(false);
    }
    function select(files: FileList | File[] | null, destination?: EvidenceTarget) {
        if (!files || busy) return;
        const selected = Array.from(files);
        if (selected.length + photos.fields.length + queue.length > 100) {
            setMessage('A report can contain up to 100 photos.');
            return;
        }
        if (
            selected.some(
                (file) =>
                    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
                    file.size > 10 * 1024 * 1024,
            )
        ) {
            setMessage('Choose JPEG, PNG, or WebP images up to 10 MB each.');
            return;
        }
        setMessage('');
        const entries = selected.map((file) => ({
            id: crypto.randomUUID(),
            file,
            progress: 0,
            target: destination,
        }));
        setQueue((current) => [...current, ...entries]);
        void upload(entries);
    }
    function remove(index: number) {
        const removed = getValues(`content.photos.${index}`);
        getValues('content.sections').forEach((section, sectionIndex) =>
            section.findings.forEach((finding, findingIndex) => {
                setValue(
                    `content.sections.${sectionIndex}.findings.${findingIndex}.photoIds`,
                    finding.photoIds.filter((id) => id !== removed.id),
                    { shouldDirty: true },
                );
            }),
        );
        for (const kind of diagramKinds) {
            getValues(`content.${kind}`)?.marks.forEach((mark, markIndex) => {
                if (mark.photoIds.includes(removed.id))
                    setValue(
                        `content.${kind}.marks.${markIndex}.photoIds`,
                        mark.photoIds.filter((id) => id !== removed.id),
                        { shouldDirty: true },
                    );
            });
        }
        photos.remove(index);
    }
    return (
        <section
            id="photo-evidence"
            tabIndex={-1}
            className="flex min-w-0 flex-col gap-4"
            aria-label="Photo evidence"
        >
            {cameraOpen && (
                <ReportCamera
                    onClose={() => setCameraOpen(false)}
                    onCapture={(file) => {
                        setCameraOpen(false);
                        select([file], target.current);
                    }}
                />
            )}
            <input
                ref={attach}
                hidden
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(event) => {
                    select(event.target.files, target.current);
                    event.target.value = '';
                }}
            />
            <h2>Photo evidence ({photos.fields.length}/100)</h2>
            <div className="rounded-lg border p-3 text-sm" role="status">
                <strong>
                    Minimum photos · {values.length}/{minimum}
                </strong>
                {missing.length > 0 && (
                    <p>
                        Choose a photo view below each uploaded image. Still required ·{' '}
                        {missing.join(', ')}
                    </p>
                )}
                {!!checklist?.requiredPhotos?.length && !missing.length && (
                    <p>All required views labelled.</p>
                )}
                {!checklist && (
                    <p>
                        Suggested views include the front, rear, sides, dashboard, odometer, engine
                        bay and tyres.
                    </p>
                )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <Button
                    type="button"
                    id="report-camera"
                    className="self-end"
                    disabled={busy || !!annotating || photos.fields.length + queue.length >= 100}
                    onClick={() => {
                        target.current = undefined;
                        setCameraOpen(true);
                    }}
                >
                    <Camera className="mr-2 size-4" aria-hidden="true" />
                    Take photo
                </Button>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="report-attach">Attach photos</Label>
                    <Input
                        id="report-attach"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={busy || !!annotating}
                        onChange={(event) => {
                            select(event.target.files);
                            event.target.value = '';
                        }}
                    />
                </div>
            </div>
            {!!suggestedPhotos?.length && (
                <p>
                    Suggested views covered ·{' '}
                    {
                        suggestedPhotos.filter((shot) =>
                            values.some((photo) => photo.shot === shot),
                        ).length
                    }
                    /{suggestedPhotos.length}. Remaining ·{' '}
                    {suggestedPhotos
                        .filter((shot) => !values.some((photo) => photo.shot === shot))
                        .join(', ') || 'None'}
                    .
                </p>
            )}
            <p>
                Up to 100 photos, 10 MB per file. Images are resized to 1920 pixels for reporting;
                check small measurements remain readable.
            </p>
            {message && <p role="alert">{message}</p>}
            {queue.map((entry) => (
                <div key={entry.id} role="status" className="flex flex-wrap items-center gap-3">
                    <span>
                        {entry.file.name}: {entry.error || `${entry.progress}%`}
                    </span>
                    {entry.error && (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void upload([entry])}
                            >
                                Retry upload
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                    setQueue((current) =>
                                        current.filter((item) => item.id !== entry.id),
                                    )
                                }
                            >
                                Remove failed upload
                            </Button>
                        </>
                    )}
                </div>
            ))}
            <div className="grid gap-4 md:grid-cols-2">
                {photos.fields.map((photo, index) => (
                    <Card key={photo.fieldKey} id={`evidence-${photo.id}`}>
                        <CardHeader>
                            <CardTitle>Photo {index + 1}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {annotating !== photo.id && (
                                <ReportPhotoImage
                                    publicId={values[index]?.publicId || photo.publicId}
                                    caption={values[index]?.caption}
                                />
                            )}
                            {values[index]?.originalPublicId && (
                                <details>
                                    <summary>View original evidence</summary>
                                    <ReportPhotoImage
                                        publicId={values[index].originalPublicId!}
                                        caption="Original evidence"
                                    />
                                </details>
                            )}
                            {annotating === photo.id && (
                                <PhotoAnnotator
                                    publicId={
                                        values[index]?.originalPublicId ||
                                        values[index]?.publicId ||
                                        photo.publicId
                                    }
                                    onCancel={() => setAnnotating(undefined)}
                                    onSave={async (file) => {
                                        const publicId = await uploadReportPhoto(file);
                                        setValue(
                                            `content.photos.${index}.originalPublicId`,
                                            values[index]?.originalPublicId ||
                                                values[index]?.publicId ||
                                                photo.publicId,
                                            { shouldDirty: true },
                                        );
                                        setValue(`content.photos.${index}.publicId`, publicId, {
                                            shouldDirty: true,
                                        });
                                        setAnnotating(undefined);
                                    }}
                                />
                            )}
                            <Label htmlFor={`replace-${photo.id}`}>
                                Replace this image (keeps finding links)
                            </Label>
                            <Input
                                id={`replace-${photo.id}`}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                disabled={busy || !!annotating}
                                onChange={async (event) => {
                                    const file = event.target.files?.[0];
                                    event.target.value = '';
                                    if (!file) return;
                                    if (
                                        !['image/jpeg', 'image/png', 'image/webp'].includes(
                                            file.type,
                                        ) ||
                                        file.size > 10 * 1024 * 1024
                                    ) {
                                        setMessage('Choose an image up to 10 MB.');
                                        return;
                                    }
                                    setBusy(true);
                                    try {
                                        const publicId = await uploadReportPhoto(file);
                                        setValue(`content.photos.${index}.publicId`, publicId, {
                                            shouldDirty: true,
                                        });
                                        setValue(
                                            `content.photos.${index}.originalPublicId`,
                                            undefined,
                                            { shouldDirty: true },
                                        );
                                    } catch {
                                        setMessage(
                                            'Replacement failed. The existing photo is retained; try again.',
                                        );
                                    } finally {
                                        setBusy(false);
                                    }
                                }}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busy || !!annotating}
                                onClick={() => setAnnotating(photo.id)}
                            >
                                Annotate photo
                            </Button>
                            <ReportTextField
                                name={`content.photos.${index}.caption`}
                                label="Caption"
                            />
                            {suggestedPhotos?.length ? (
                                <ReportSelect
                                    name={`content.photos.${index}.shot`}
                                    label="Photo view"
                                    options={suggestedPhotos.map((shot) => [
                                        shot,
                                        checklist?.requiredPhotos?.includes(shot)
                                            ? shot + ' (required)'
                                            : shot,
                                    ])}
                                />
                            ) : null}
                            <ReportTextField
                                name={`content.photos.${index}.location`}
                                label="Photo location"
                            />
                            <ReportSelect
                                name={`content.photos.${index}.category`}
                                label="Category"
                                options={[
                                    'overview',
                                    'defect',
                                    'measurement',
                                    'dashboard',
                                    'document',
                                ].map((value) => [value, value])}
                            />
                        </CardContent>
                        <CardFooter className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busy || !!annotating || index === 0}
                                onClick={() => photos.move(index, index - 1)}
                            >
                                Move earlier
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={
                                    busy || !!annotating || index === photos.fields.length - 1
                                }
                                onClick={() => photos.move(index, index + 1)}
                            >
                                Move later
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busy || !!annotating}
                                onClick={() => remove(index)}
                            >
                                Remove photo
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>
        </section>
    );
});
