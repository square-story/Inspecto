import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Video } from 'lucide-react';
import axiosInstance from '@/api/axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReportVideo } from '@/components/reports/ReportVideo';
import type { ReportFormValues } from '@/features/inspection/report-form';

export function ReportVideoEditor({
    inspectionId,
    busy,
    onBusy,
}: {
    inspectionId: string;
    busy: boolean;
    onBusy: (pending: boolean) => void;
}) {
    const { control, setValue, getValues } = useFormContext<ReportFormValues>();
    const clips = useWatch({ control, name: 'content.videos' }) ?? [];
    const [message, setMessage] = useState('');
    async function upload(file: File) {
        if (busy || clips.length >= 5) return;
        if (
            !['video/mp4', 'video/quicktime', 'video/webm'].includes(file.type) ||
            file.size > 25 * 1024 * 1024 ||
            file.size === 0
        ) {
            setMessage('Choose an MP4, MOV or WebM video up to 25 MB.');
            return;
        }
        onBusy(true);
        setMessage('Uploading video…');
        try {
            const { data } = await axiosInstance.post<{ id: string }>(
                `/inspections/${inspectionId}/report-videos`,
                file,
                {
                    headers: { 'Content-Type': file.type },
                    timeout: 120000,
                    onUploadProgress: (event) =>
                        setMessage(
                            event.total && event.loaded < event.total
                                ? `Uploading video · ${Math.round((event.loaded / event.total) * 100)}%`
                                : 'Processing video…',
                        ),
                },
            );
            if (!data.id) throw new Error('Missing video');
            const existing = getValues('content.videos') ?? [];
            setValue(
                'content.videos',
                [...existing, { id: data.id, caption: `Video ${existing.length + 1}` }],
                { shouldDirty: true },
            );
            setMessage('Video uploaded. Add a caption to explain what it shows.');
        } catch {
            setMessage('Video upload failed. Select the clip again to retry.');
        } finally {
            onBusy(false);
        }
    }
    return (
        <section className="min-w-0 space-y-3 rounded-xl border p-4" id="video-evidence">
            <h3 className="flex items-center gap-2 font-semibold">
                <Video size={18} />
                Video evidence ({clips.length}/5)
            </h3>
            <p className="text-sm text-muted-foreground">
                Optional · MP4, MOV or WebM up to 25 MB each. Customers can play clips in the online
                report.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
                {['Record video', 'Attach video'].map((label, i) => (
                    <label key={label} className="min-w-0 space-y-1 text-sm">
                        {label}
                        <Input
                            type="file"
                            accept="video/mp4,video/quicktime,video/webm"
                            capture={i === 0 ? 'environment' : undefined}
                            disabled={busy || clips.length >= 5}
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                event.target.value = '';
                                if (file) void upload(file);
                            }}
                        />
                    </label>
                ))}
            </div>
            <p className="text-sm" role="status">
                {message}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
                {clips.map((clip, i) => (
                    <div key={clip.id} className="min-w-0 space-y-2">
                        <ReportVideo inspectionId={inspectionId} clip={clip} />
                        <label className="block text-sm">
                            Video {i + 1} caption
                            <Input
                                maxLength={240}
                                value={clip.caption}
                                onChange={(event) =>
                                    setValue(`content.videos.${i}.caption`, event.target.value, {
                                        shouldDirty: true,
                                    })
                                }
                            />
                        </label>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() => {
                                setValue(
                                    'content.videos',
                                    clips.filter((c) => c.id !== clip.id),
                                    { shouldDirty: true },
                                );
                                setMessage('Video removed from this draft.');
                            }}
                        >
                            Remove video
                        </Button>
                    </div>
                ))}
            </div>
        </section>
    );
}
