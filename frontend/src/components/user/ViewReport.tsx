import { ReportHistory } from '@/components/reports/ReportHistory';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { InspectionService } from '@/services/inspection.service';
import type { Inspection } from '@/features/inspection/types';
import { ReportDocument } from '@/components/reports/ReportDocument';
import { getSignedPdfUrl } from '@/utils/cloudinary';

export default function UserReportPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [inspection, setInspection] = useState<Inspection>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [downloading, setDownloading] = useState(false);
    useEffect(() => {
        let active = true;
        void (async () => {
            try {
                const result = await InspectionService.getInspectionById(id || '');
                if (active) {
                    if (result) setInspection(result);
                    else setError('Inspection not found');
                }
            } catch {
                if (active) setError('Unable to load this report. Please try again.');
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [id]);
    async function download() {
        if (!inspection?.report?.reportPdfUrl) return;
        setDownloading(true);
        setError('');
        // Open synchronously so browsers do not block the tab after the URL request.
        const tab = window.open('about:blank', '_blank');
        if (tab) tab.opener = null;
        try {
            const url = await getSignedPdfUrl(inspection.report.reportPdfUrl);
            if (tab) tab.location.href = url;
            else setError('Allow popups to open the PDF, then try again.');
        } catch {
            tab?.close();
            setError('Unable to open the PDF. Please try again.');
        } finally {
            setDownloading(false);
        }
    }
    if (loading) return <Skeleton className="h-64 w-full" />;
    return (
        <div className="container mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
            <Button variant="ghost" onClick={() => navigate(-1)}>
                Back
            </Button>
            {error && <p role="alert">{error}</p>}
            {inspection && (
                <>
                    <Card>
                        <CardHeader>
                            <CardTitle>Vehicle inspection report</CardTitle>
                            <CardDescription>
                                {inspection.bookingReference} · {inspection.vehicle?.make}{' '}
                                {inspection.vehicle?.vehicleModel} ·{' '}
                                {inspection.vehicle?.registrationNumber}
                            </CardDescription>
                        </CardHeader>
                    </Card>
                    {inspection.report?.status === 'completed' ? (
                        <>
                            <Button
                                disabled={!inspection.report.reportPdfUrl || downloading}
                                onClick={() => void download()}
                            >
                                {downloading ? 'Opening PDF…' : 'Open PDF report'}
                            </Button>
                            <ReportDocument
                                inspectionId={inspection._id}
                                report={inspection.report}
                            />
                            <ReportHistory
                                inspectionId={inspection._id}
                                version={inspection.report.version}
                            />
                        </>
                    ) : (
                        <p>Your report will appear here when the inspector submits it.</p>
                    )}
                </>
            )}
        </div>
    );
}
