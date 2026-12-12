import { useSignedImage } from '@/hooks/useSignedImage';

export function ReportPhotoImage({ publicId, caption }: { publicId: string; caption?: string }) {
    const { imageUrl, isLoading, error } = useSignedImage(publicId);
    if (isLoading) return <p role="status">Loading photo…</p>;
    if (error || !imageUrl) return <p>Photo unavailable</p>;
    return (
        <a href={imageUrl} target="_blank" rel="noreferrer">
            <img
                src={imageUrl}
                alt={caption || 'Inspection evidence'}
                loading="lazy"
                className="max-h-80 w-full object-contain"
            />
        </a>
    );
}
