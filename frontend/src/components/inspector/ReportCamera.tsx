import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

interface CameraProps {
    onCapture: (file: File) => void;
    onClose: () => void;
}

export function ReportCamera(props: CameraProps) {
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) props.onClose();
            }}
        >
            <DialogContent className="max-h-[95dvh] max-w-2xl overflow-y-auto">
                <DialogTitle>Take photo</DialogTitle>
                <DialogDescription>
                    Check that the detail is clear before adding it to the report.
                </DialogDescription>
                <CameraPreview {...props} />
            </DialogContent>
        </Dialog>
    );
}

function CameraPreview({ onCapture, onClose }: CameraProps) {
    const video = useRef<HTMLVideoElement>(null);
    const [ready, setReady] = useState(false);
    const [photo, setPhoto] = useState<File>();
    const [preview, setPreview] = useState('');
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (photo) {
            const url = URL.createObjectURL(photo);
            setPreview(url);
            return () => URL.revokeObjectURL(url);
        }
        const player = video.current;
        if (!player) return;
        if (!navigator.mediaDevices?.getUserMedia) {
            setError('Camera unavailable. Open this page over HTTPS or use Attach photos.');
            return;
        }
        let active = true;
        let stream: MediaStream | undefined;
        function stop() {
            stream?.getTracks().forEach((track) => track.stop());
        }
        async function start(player: HTMLVideoElement) {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: {
                        facingMode: { ideal: 'environment' },
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                    },
                });
                if (!active) return stop();
                stream.getVideoTracks()[0]?.addEventListener('ended', () => {
                    if (!active) return;
                    setReady(false);
                    setError('Camera disconnected. Reconnect it and try again.');
                });
                player.srcObject = stream;
                await player.play();
            } catch (reason) {
                stop();
                if (!active) return;
                setError(
                    reason instanceof DOMException && reason.name === 'NotAllowedError'
                        ? 'Camera access denied. Allow camera access in your browser or use Attach photos.'
                        : 'Cannot start the camera. Check that it is connected and available, or use Attach photos.',
                );
            }
        }
        void start(player);
        return () => {
            active = false;
            stop();
            player.srcObject = null;
        };
    }, [photo, attempt]);

    function capture() {
        const player = video.current;
        if (!player?.videoWidth || !player.videoHeight) return;
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1920 / Math.max(player.videoWidth, player.videoHeight));
        canvas.width = Math.round(player.videoWidth * scale);
        canvas.height = Math.round(player.videoHeight * scale);
        const context = canvas.getContext('2d');
        if (!context) return setError('Unable to capture this frame. Try again.');
        context.drawImage(player, 0, 0, canvas.width, canvas.height);
        setReady(false);
        canvas.toBlob(
            (blob) => {
                if (!blob) return setError('Unable to capture this frame. Try again.');
                setPhoto(new File([blob], `inspection-${Date.now()}.jpg`, { type: 'image/jpeg' }));
            },
            'image/jpeg',
            0.95,
        );
    }

    return (
        <>
            {photo ? (
                <img
                    className="max-h-[55dvh] w-full object-contain"
                    src={preview}
                    alt="Captured photo"
                />
            ) : (
                <video
                    className="max-h-[55dvh] w-full bg-black"
                    aria-label="Live camera preview"
                    ref={video}
                    muted
                    playsInline
                    autoPlay
                    onPlaying={() => setReady(true)}
                />
            )}
            {error && <p role="alert">{error}</p>}
            {!ready && !photo && !error && <p role="status">Starting camera…</p>}
            <div className="flex flex-wrap gap-2">
                {photo ? (
                    <>
                        <Button type="button" onClick={() => onCapture(photo)}>
                            Use photo
                        </Button>
                        <Button type="button" variant="outline" onClick={() => setPhoto(undefined)}>
                            Retake
                        </Button>
                    </>
                ) : error ? (
                    <Button
                        type="button"
                        onClick={() => {
                            setReady(false);
                            setError('');
                            setAttempt((value) => value + 1);
                        }}
                    >
                        Retry camera
                    </Button>
                ) : (
                    <Button type="button" disabled={!ready} onClick={capture}>
                        Capture photo
                    </Button>
                )}
                <Button type="button" variant="outline" onClick={onClose}>
                    Cancel
                </Button>
            </div>
        </>
    );
}
