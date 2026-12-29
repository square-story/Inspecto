import axios from 'axios';
export async function compressPhoto(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
        const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing unavailable');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
                (blob) => (blob ? resolve(blob) : reject(new Error('Image processing failed'))),
                'image/jpeg',
                0.9,
            ),
        );
    } finally {
        bitmap.close();
    }
}

export async function uploadReportPhoto(
    file: File,
    onProgress?: (progress: number) => void,
): Promise<string> {
    const blob = await compressPhoto(file);
    const data = new FormData();
    data.append('file', blob, `${crypto.randomUUID()}.jpg`);
    data.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET);
    const response = await axios.post<{ public_id: string }>(
        `https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload`,
        data,
        {
            timeout: 60_000,
            onUploadProgress: (progress) =>
                onProgress?.(
                    Math.round((progress.loaded / (progress.total || progress.loaded)) * 100),
                ),
        },
    );
    if (!response.data.public_id) throw new Error('Upload returned no image reference');
    return response.data.public_id;
}
