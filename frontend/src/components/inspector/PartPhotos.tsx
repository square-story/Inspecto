import { useEffect, useRef, useState } from 'react';
import { Camera, Paperclip, X } from 'lucide-react';
import { photoSelectionError } from '@/features/inspection/report-upload';
import type { ReportPhoto } from '@/features/inspection/report-content';
import { useSignedImage } from '@/hooks/useSignedImage';
import { Button } from '@/components/ui/button';
import { ReportCamera } from './ReportCamera';

function Preview({ file }: { file: File }) {
    const [url, setUrl] = useState<string>();
    useEffect(() => {
        const src = URL.createObjectURL(file);
        setUrl(src);
        return () => URL.revokeObjectURL(src);
    }, [file]);
    return <img className="size-20 rounded-md object-cover" alt="" src={url} />;
}

export function PartPhotos({
    photos,
    selected,
    toggle,
    files,
    change,
}: {
    photos: ReportPhoto[];
    selected: string[];
    toggle: (id: string) => void;
    files: File[];
    change: (files: File[]) => void;
}) {
    const [camera, setCamera] = useState(false);
    const [error, setError] = useState('');
    const picker = useRef<HTMLInputElement>(null);
    const count = photos.length + files.length;
    function add(batch: File[]) {
        const message = photoSelectionError(batch, count);
        setError(message);
        if (!message) change([...files, ...batch]);
    }
    return (
        <fieldset className="min-w-0 space-y-2">
            <legend className="text-sm font-semibold">
                Photos ({selected.length + files.length})
            </legend>
            <div className="grid grid-cols-2 gap-2">
                <Button
                    type="button"
                    className="h-11 px-1"
                    disabled={count >= 100}
                    onClick={() => setCamera(true)}
                >
                    <Camera /> Take photo
                </Button>
                <Button
                    type="button"
                    className="h-11 px-1"
                    variant="outline"
                    disabled={count >= 100}
                    onClick={() => picker.current?.click()}
                >
                    <Paperclip /> Attach photos
                </Button>
                <input
                    hidden
                    ref={picker}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                        add(Array.from(event.target.files ?? []));
                        event.target.value = '';
                    }}
                />
            </div>
            {camera && (
                <ReportCamera
                    onClose={() => setCamera(false)}
                    onCapture={(file) => {
                        setCamera(false);
                        add([file]);
                    }}
                />
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {count >= 100 && <p className="text-sm">Report photo limit reached (100).</p>}
            {!!files.length && (
                <>
                    <p role="status" className="text-sm">
                        {files.length} ready to upload on save
                    </p>
                    <div className="flex gap-2 overflow-x-auto">
                        {files.map((file, i) => (
                            <button
                                key={i}
                                type="button"
                                className="relative shrink-0"
                                aria-label={`Remove new photo ${i + 1}`}
                                onClick={() => {
                                    change(files.filter((_, index) => i !== index));
                                    setError('');
                                }}
                            >
                                <Preview file={file} />
                                <X className="absolute right-1 top-1 rounded-full bg-black/75 p-1 text-white" />
                            </button>
                        ))}
                    </div>
                </>
            )}
            <ExistingPhotos photos={photos} selected={selected} toggle={toggle} />
        </fieldset>
    );
}

export function PhotoThumbnail({ publicId }: { publicId: string }) {
    const { imageUrl, error } = useSignedImage(publicId);
    return imageUrl ? (
        <img src={imageUrl} alt="" loading="lazy" className="w-full rounded object-cover" />
    ) : (
        <span className="text-xs">{error ? 'Unavailable' : 'Loading…'}</span>
    );
}

export function ExistingPhotos({
    photos,
    selected,
    toggle,
}: {
    photos: ReportPhoto[];
    selected: string[];
    toggle: (id: string) => void;
}) {
    if (!photos.length) return null;
    return (
        <>
            <p className="text-sm">Link existing photos ({selected.length})</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
                {photos.map((photo, index) => (
                    <label
                        key={photo.id}
                        className="w-24 shrink-0 cursor-pointer rounded-lg border p-1 text-xs has-[:checked]:border-primary [&_img]:h-16 [&_img]:rounded [&_img]:object-cover"
                    >
                        <PhotoThumbnail publicId={photo.publicId} />
                        <span className="flex items-center gap-1 pt-2">
                            <input
                                type="checkbox"
                                checked={selected.includes(photo.id)}
                                onChange={() => toggle(photo.id)}
                            />
                            Photo {index + 1}
                        </span>
                    </label>
                ))}
            </div>
        </>
    );
}
