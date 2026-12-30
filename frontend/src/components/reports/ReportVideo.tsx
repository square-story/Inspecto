import { useState } from 'react';
import { PlayCircle } from 'lucide-react';
import axiosInstance from '@/api/axios';
import { Button } from '@/components/ui/button';

export function ReportVideo({
    inspectionId,
    clip,
}: {
    inspectionId: string;
    clip: { id: string; caption: string };
}) {
    const [source, setSource] = useState('');
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    async function open() {
        setLoading(true);
        setFailed(false);
        try {
            const result = await axiosInstance.get<{ url: string }>(
                `/inspections/${inspectionId}/report-videos/${clip.id}`,
            );
            if (!result.data.url) throw new Error('Missing video');
            setSource(result.data.url);
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }
    return (
        <figure className="min-w-0 space-y-2 rounded-xl border p-3">
            <figcaption className="break-words text-sm font-medium">
                {clip.caption || 'Inspection video'}
            </figcaption>
            {source ? (
                <video
                    className="max-h-80 w-full rounded-lg bg-black"
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={clip.caption || 'Inspection video'}
                    src={source}
                    onError={() => {
                        setSource('');
                        setFailed(true);
                    }}
                />
            ) : (
                <Button
                    type="button"
                    variant="outline"
                    className="h-14 w-full"
                    disabled={loading}
                    onClick={open}
                >
                    <PlayCircle />
                    {loading ? 'Opening video…' : failed ? 'Retry video' : 'Open video'}
                </Button>
            )}
            {failed && (
                <p role="alert" className="text-sm text-destructive">
                    Video unavailable. Check the connection or try again later.
                </p>
            )}
        </figure>
    );
}
