import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { ReportPhoto } from '@/features/inspection/report-content';
import { ReportPhotoImage } from './ReportPhoto';

export function ReportGallery({ photos }: { photos: ReportPhoto[] }) {
    const [index, setIndex] = useState(0);
    const photo = photos[index];
    if (!photo) return null;
    return (
        <Dialog
            onOpenChange={(open) => {
                if (open) setIndex(0);
            }}
        >
            <DialogTrigger className="inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4">
                <ImageIcon size={16} />
                {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
                <DialogTitle>
                    Photo {index + 1} of {photos.length}
                </DialogTitle>
                <DialogDescription className="break-words">
                    {[photo.caption, photo.location].filter(Boolean).join(' · ') ||
                        'Inspection evidence'}
                </DialogDescription>
                <ReportPhotoImage
                    key={photo.publicId}
                    publicId={photo.publicId}
                    caption={photo.caption}
                />
                {photos.length > 1 && (
                    <div className="flex justify-between">
                        <Button
                            variant="outline"
                            type="button"
                            disabled={!index}
                            onClick={() => setIndex(index - 1)}
                        >
                            Previous photo
                        </Button>
                        <Button
                            type="button"
                            disabled={index === photos.length - 1}
                            onClick={() => setIndex(index + 1)}
                        >
                            Next photo
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
