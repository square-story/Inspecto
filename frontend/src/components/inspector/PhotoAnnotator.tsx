import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useSignedImage } from '@/hooks/useSignedImage';
interface Mark {
    tool: 'arrow' | 'circle' | 'rectangle' | 'text';
    x: number;
    y: number;
    endX: number;
    endY: number;
    text: string;
}
export function PhotoAnnotator({
    publicId,
    onSave,
    onCancel,
}: {
    publicId: string;
    onSave: (file: File) => Promise<void>;
    onCancel: () => void;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const source = useRef<HTMLImageElement>();
    const start = useRef<{ x: number; y: number }>();
    const { imageUrl } = useSignedImage(publicId);
    const [marks, setMarks] = useState<Mark[]>([]);
    const [tool, setTool] = useState<Mark['tool']>('arrow');
    const [text, setText] = useState('');
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!imageUrl) return;
        let active = true;
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => {
            if (!active || !canvas.current) return;
            source.current = image;
            const scale = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight));
            canvas.current.width = Math.round(image.naturalWidth * scale);
            canvas.current.height = Math.round(image.naturalHeight * scale);
            setReady(true);
        };
        image.onerror = () => {
            if (active) setError('Unable to load the original photo for annotation.');
        };
        image.src = imageUrl;
        return () => {
            active = false;
        };
    }, [imageUrl]);
    useEffect(() => {
        const context = canvas.current?.getContext('2d');
        const image = source.current;
        if (!context || !image || !ready || !canvas.current) return;
        context.clearRect(0, 0, canvas.current.width, canvas.current.height);
        context.drawImage(image, 0, 0, canvas.current.width, canvas.current.height);
        const width = Math.max(3, canvas.current.width / 250);
        context.strokeStyle = '#e32222';
        context.fillStyle = '#e32222';
        context.lineWidth = width;
        context.font = `bold ${Math.max(20, canvas.current.width / 40)}px Arial`;
        marks.forEach((mark) => {
            context.beginPath();
            if (mark.tool === 'rectangle')
                context.strokeRect(mark.x, mark.y, mark.endX - mark.x, mark.endY - mark.y);
            else if (mark.tool === 'circle') {
                context.ellipse(
                    (mark.x + mark.endX) / 2,
                    (mark.y + mark.endY) / 2,
                    Math.max(width, Math.abs(mark.endX - mark.x) / 2),
                    Math.max(width, Math.abs(mark.endY - mark.y) / 2),
                    0,
                    0,
                    Math.PI * 2,
                );
                context.stroke();
            } else if (mark.tool === 'text') context.fillText(mark.text, mark.x, mark.y);
            else {
                const angle = Math.atan2(mark.endY - mark.y, mark.endX - mark.x);
                const head = width * 5;
                context.moveTo(mark.x, mark.y);
                context.lineTo(mark.endX, mark.endY);
                context.moveTo(
                    mark.endX - head * Math.cos(angle - Math.PI / 6),
                    mark.endY - head * Math.sin(angle - Math.PI / 6),
                );
                context.lineTo(mark.endX, mark.endY);
                context.lineTo(
                    mark.endX - head * Math.cos(angle + Math.PI / 6),
                    mark.endY - head * Math.sin(angle + Math.PI / 6),
                );
                context.stroke();
            }
        });
    }, [marks, ready]);
    function position(event: React.PointerEvent<HTMLCanvasElement>) {
        const bounds = event.currentTarget.getBoundingClientRect();
        return {
            x: ((event.clientX - bounds.left) / bounds.width) * event.currentTarget.width,
            y: ((event.clientY - bounds.top) / bounds.height) * event.currentTarget.height,
        };
    }
    return (
        <div className="flex flex-col gap-3">
            <p>
                Annotate the original image. Drag to draw; tap to place a text label. The original
                is retained.
            </p>
            <ToggleGroup
                type="single"
                value={tool}
                onValueChange={(value) => {
                    if (['arrow', 'circle', 'rectangle', 'text'].includes(value))
                        setTool(value as Mark['tool']);
                }}
                aria-label="Annotation tool"
            >
                {(['arrow', 'circle', 'rectangle', 'text'] as const).map((value) => (
                    <ToggleGroupItem key={value} value={value} aria-label={value}>
                        {value}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
            {tool === 'text' && (
                <>
                    <Label htmlFor="annotation-label">Text label</Label>
                    <Input
                        id="annotation-label"
                        maxLength={100}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                    />
                </>
            )}
            <canvas
                ref={canvas}
                aria-label="Photo annotation canvas; use the caption field as a text alternative"
                className="max-h-96 max-w-full touch-none border"
                onPointerDown={(event) => {
                    if (!ready || busy) return;
                    start.current = position(event);
                    event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerUp={(event) => {
                    if (!start.current) return;
                    const end = position(event);
                    setMarks((current) => [
                        ...current,
                        { tool, ...start.current!, endX: end.x, endY: end.y, text },
                    ]);
                    start.current = undefined;
                }}
                onPointerCancel={() => {
                    start.current = undefined;
                }}
            />
            {error && <p role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    variant="outline"
                    disabled={!marks.length || busy}
                    onClick={() => setMarks((current) => current.slice(0, -1))}
                >
                    Undo
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setMarks([])}
                >
                    Reset
                </Button>
                <Button
                    type="button"
                    disabled={!ready || busy || !marks.length}
                    onClick={async () => {
                        setBusy(true);
                        setError('');
                        try {
                            const blob = await new Promise<Blob>((resolve, reject) =>
                                canvas.current?.toBlob(
                                    (value) =>
                                        value
                                            ? resolve(value)
                                            : reject(new Error('Image export failed')),
                                    'image/jpeg',
                                    0.95,
                                ),
                            );
                            await onSave(
                                new File([blob], 'annotated-evidence.jpg', { type: 'image/jpeg' }),
                            );
                        } catch {
                            setError(
                                'Unable to save annotation. Your original is unchanged; try again.',
                            );
                        } finally {
                            setBusy(false);
                        }
                    }}
                >
                    Save annotation
                </Button>
                <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
                    Cancel annotation
                </Button>
            </div>
        </div>
    );
}
