import { useEffect, useState } from 'react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSignedImage } from '@/hooks/useSignedImage';
import type { ReportFormValues } from '@/features/inspection/report-form';
import { ReportTextField, ReportSelect } from './ReportFields';

interface UploadEntry { id: string; file: File; progress: number; error?: string; }
async function compressPhoto(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
        const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing unavailable');
        context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image processing failed')), 'image/jpeg', 0.9));
    } finally { bitmap.close(); }
}
export function ReportPhotoImage({ publicId, caption }: { publicId: string; caption?: string }) {
    const { imageUrl, isLoading, error } = useSignedImage(publicId);
    if (isLoading) return <p role="status">Loading photo…</p>;
    if (error || !imageUrl) return <p>Photo unavailable</p>;
    return <a href={imageUrl} target="_blank" rel="noreferrer"><img src={imageUrl} alt={caption || 'Inspection evidence'} loading="lazy" className="max-h-80 w-full object-contain" /></a>;
}
export function ReportEvidenceEditor({ onPendingChange }: { onPendingChange: (pending: boolean) => void }) {
    const { control, getValues, setValue } = useFormContext<ReportFormValues>();
    const photos = useFieldArray({ control, name: 'content.photos', keyName: 'fieldKey' });
    const values = useWatch({ control, name: 'content.photos' });
    const [queue, setQueue] = useState<UploadEntry[]>([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    useEffect(() => onPendingChange(busy || queue.length > 0), [busy, queue.length, onPendingChange]);
    async function upload(entries: UploadEntry[]) {
        setBusy(true);
        for (const entry of entries) {
            try {
                const blob = await compressPhoto(entry.file);
                const data = new FormData(); data.append('file', blob, `${entry.id}.jpg`); data.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET);
                const response = await axios.post<{ public_id: string }>(`https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload`, data, {
                    timeout: 60_000,
                    onUploadProgress: progress => setQueue(current => current.map(item => item.id === entry.id ? { ...item, progress: Math.round(progress.loaded / (progress.total || progress.loaded) * 100) } : item)),
                });
                if (!response.data.public_id) throw new Error('Upload returned no image reference');
                photos.append({ id: entry.id, publicId: response.data.public_id, caption: entry.file.name, category: 'overview' });
                setQueue(current => current.filter(item => item.id !== entry.id));
            } catch {
                setQueue(current => current.map(item => item.id === entry.id ? { ...item, error: 'Upload failed. Retry or remove this file.' } : item));
            }
        }
        setBusy(false);
    }
    function select(files: FileList | null) {
        if (!files || busy) return;
        const selected = Array.from(files);
        if (selected.length + photos.fields.length + queue.length > 100) { setMessage('A report can contain up to 100 photos.'); return; }
        if (selected.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) { setMessage('Choose JPEG, PNG, or WebP images up to 10 MB each.'); return; }
        setMessage('');
        const entries = selected.map(file => ({ id: crypto.randomUUID(), file, progress: 0 }));
        setQueue(current => [...current, ...entries]); void upload(entries);
    }
    function remove(index: number) {
        const removed = getValues(`content.photos.${index}`);
        getValues('content.sections').forEach((section, sectionIndex) => section.findings.forEach((finding, findingIndex) => {
            setValue(`content.sections.${sectionIndex}.findings.${findingIndex}.photoIds`, finding.photoIds.filter(id => id !== removed.id), { shouldDirty: true });
        }));
        photos.remove(index);
    }
    return <section className="flex flex-col gap-4" aria-label="Photo evidence">
        <h2>Photo evidence ({photos.fields.length}/100)</h2>
        <p>Suggested coverage: front, rear, both sides, dashboard, odometer, engine bay, and each tire. Link relevant photos to findings below.</p>
        <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2"><Label htmlFor="report-camera">Take photo</Label><Input id="report-camera" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={busy} onChange={event => { select(event.target.files); event.target.value = ''; }} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="report-attach">Attach photos</Label><Input id="report-attach" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={event => { select(event.target.files); event.target.value = ''; }} /></div>
        </div>
        <p>Up to 100 photos, 10 MB per file. Images are resized to 1920 pixels for reporting; check small measurements remain readable.</p>
        {message && <p role="alert">{message}</p>}
        {queue.map(entry => <div key={entry.id} role="status" className="flex flex-wrap items-center gap-3">
            <span>{entry.file.name}: {entry.error || `${entry.progress}%`}</span>
            {entry.error && <><Button type="button" variant="outline" disabled={busy} onClick={() => void upload([entry])}>Retry upload</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setQueue(current => current.filter(item => item.id !== entry.id))}>Remove failed upload</Button></>}
        </div>)}
        <div className="grid gap-4 md:grid-cols-2">{photos.fields.map((photo, index) => <Card key={photo.fieldKey}>
            <CardHeader><CardTitle>Photo {index + 1}</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-3"><ReportPhotoImage publicId={photo.publicId} caption={values[index]?.caption} />
                <ReportTextField name={`content.photos.${index}.caption`} label="Caption" />
                <ReportTextField name={`content.photos.${index}.location`} label="Photo location" />
                <ReportSelect name={`content.photos.${index}.category`} label="Category" options={['overview', 'defect', 'measurement', 'dashboard', 'document'].map(value => [value, value])} />
            </CardContent>
            <CardFooter className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={index === 0} onClick={() => photos.move(index, index - 1)}>Move earlier</Button><Button type="button" variant="outline" disabled={index === photos.fields.length - 1} onClick={() => photos.move(index, index + 1)}>Move later</Button><Button type="button" variant="outline" onClick={() => remove(index)}>Remove photo</Button></CardFooter>
        </Card>)}</div>
    </section>;
}
