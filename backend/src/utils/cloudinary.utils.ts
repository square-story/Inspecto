import { v2 as cloudinary } from 'cloudinary';
import appConfig from '../config/app.config';
import { Readable } from 'stream';


cloudinary.config({
    cloud_name: appConfig.cloud_name,
    api_key: appConfig.api_key,
    api_secret: appConfig.api_secret,
});


interface CloudinarySignOptions {
    publicId: string;
    transformations?: string;
    expiresAt?: number; // Timestamp in seconds
}


/**
 * Generates a signed URL for a Cloudinary resource
 * @param options Configuration options for the signed URL
 * @returns Signed URL string
 */
export const generateSignedUrl = (options: CloudinarySignOptions): string => {
    const { publicId, transformations = '', expiresAt } = options;

    const expiration = expiresAt || Math.floor(Date.now() / 1000) + 3600;

    // Generate the signed URL
    const signedUrl = cloudinary.url(publicId, {
        secure: true,
        sign_url: true,
        transformation: transformations ? transformations.split(',') : [],
        expires_at: expiration
    });

    return signedUrl;
};


/**
 * Generates a signed URL with specific transformations for different image types
 * @param publicId Cloudinary public ID
 * @param type Type of image (certificate, signature, face, etc.)
 * @returns Signed URL with appropriate transformations
 */
export const getSignedImageUrl = (
    publicId: string,
    type: 'certificate' | 'signature' | 'face' | 'none' = 'none'
): string => {
    let transformations = '';

    switch (type) {
        case 'certificate':
            transformations = 'c_fill,w_800,h_600';
            break;
        case 'signature':
            transformations = 'c_crop,w_300,h_100,g_face';
            break;
        case 'face':
            transformations = 'c_crop,w_300,h_300,g_face';
            break;
        default:
            // No transformations
            break;
    }

    return generateSignedUrl({
        publicId,
        transformations,
        // Set expiration to 1 hour from now
        expiresAt: Math.floor(Date.now() / 1000) + 3600
    });
};


export const uploadToCloudinary = (
    buffer: Buffer,
    publicId: string,
    resourceType: 'image' | 'pdf' = 'image'
): Promise<string> => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                public_id: publicId,
                resource_type: resourceType === 'pdf' ? 'raw' : 'image',
                format: resourceType === 'pdf' ? 'pdf' : undefined,
            },
            (error, result) => {
                if (error) return reject(error);
                if (!result) return reject(new Error('Upload failed'));
                resolve(result.secure_url);
            }
        );
        // Convert buffer to stream and pipe to uploadStream
        const readableStream = new Readable({
            read() {
                this.push(buffer);
                this.push(null);
            }
        });

        readableStream.pipe(uploadStream);
    });
}


export const getSignedPdfUrl = (publicId: string) => {
    const timestamp = Math.floor(Date.now() / 1000);
    const expiresAt = timestamp + 3600;

    const signature = cloudinary.utils.private_download_url(
        publicId,
        'pdf',
        {
            resource_type: 'raw',
            type: 'upload',
            expires_at: expiresAt
        }
    );

    return signature
}
/** Only server-generated Cloudinary URLs may be fetched for PDF embedding. */
export async function loadReportPhoto(publicId: string): Promise<Buffer> {
    if (!/^[a-zA-Z0-9_./-]+$/.test(publicId) || publicId.split('/').includes('..')) throw new Error('Invalid image reference');
    const url = cloudinary.url(publicId, { secure: true, sign_url: true, resource_type: 'image', transformation: [{ width: 1200, crop: 'limit', quality: 75, fetch_format: 'jpg' }] });
    const parsed = new URL(url);
    if (parsed.origin !== 'https://res.cloudinary.com' || !parsed.pathname.startsWith(`/${appConfig.cloud_name}/`)) throw new Error('Unexpected media origin');
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000), redirect: 'error' });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Image unavailable');
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Empty image response');
    const chunks: Buffer[] = [];
    let size = 0;
    try {
        while (true) {
            const item = await reader.read(); if (item.done) break;
            size += item.value.length;
            if (size > 4 * 1024 * 1024) { await reader.cancel(); throw new Error('Image exceeds PDF size limit'); }
            chunks.push(Buffer.from(item.value));
        }
    } finally { reader.releaseLock(); }
    return Buffer.concat(chunks);
}

export function storeReportVideo(publicId: string, bytes: Buffer): Promise<void> {
    return new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({
            public_id: publicId, resource_type: 'video', type: 'authenticated',
            allowed_formats: ['mp4', 'mov', 'webm'], overwrite: false,
        }, (error, result) => {
            if (error || result?.public_id !== publicId) reject(error ?? new Error('Video unavailable'));
            else resolve();
        }).on('error', reject).end(bytes);
    });
}

export function signedReportVideo(publicId: string): string {
    return cloudinary.url(publicId, {
        secure: true, resource_type: 'video', type: 'authenticated', sign_url: true,
        video_codec: 'h264', format: 'mp4',
    });
}
