import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { InspectionService, ReportRevision } from '@/services/inspection.service';
import { ReportDocument } from './ReportDocument';
import { getSignedPdfUrl } from '@/utils/cloudinary';
export function ReportHistory({
    inspectionId,
    version,
}: {
    inspectionId: string;
    version: number;
}) {
    const [history, setHistory] = useState<ReportRevision[]>([]);
    const [selected, setSelected] = useState<ReportRevision>();
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [more, setMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    useEffect(() => {
        let active = true;
        void InspectionService.reportHistory(inspectionId)
            .then((data) => {
                if (active) {
                    setHistory(data);
                    setPage(1);
                    setMore(data.length === 10);
                }
            })
            .catch(() => {
                if (active) setError('Unable to load revision history');
            });
        return () => {
            active = false;
        };
    }, [inspectionId, version]);
    async function openPdf(url: string) {
        const tab = window.open('about:blank', '_blank');
        if (tab) tab.opener = null;
        try {
            const signed = await getSignedPdfUrl(url);
            if (tab) tab.location.href = signed;
        } catch {
            tab?.close();
            setError('Unable to open this revision PDF');
        }
    }
    if (!history.length && !error) return null;
    return (
        <Card>
            <CardHeader>
                <CardTitle>Previous report revisions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                {error && <p role="alert">{error}</p>}
                {history.map((item) => (
                    <div key={item.version} className="flex flex-col gap-2">
                        <p>
                            Revision {item.version} · {new Date(item.createdAt).toLocaleString()}
                        </p>
                        <p>Correction reason: {item.reason}</p>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                variant="outline"
                                onClick={() =>
                                    setSelected(
                                        selected?.version === item.version ? undefined : item,
                                    )
                                }
                            >
                                View revision {item.version}
                            </Button>
                            {item.report.reportPdfUrl && (
                                <Button
                                    variant="outline"
                                    onClick={() => void openPdf(item.report.reportPdfUrl!)}
                                >
                                    Open revision PDF
                                </Button>
                            )}
                        </div>
                    </div>
                ))}
                {more && (
                    <Button
                        variant="outline"
                        disabled={loadingMore}
                        onClick={async () => {
                            setLoadingMore(true);
                            try {
                                const next = await InspectionService.reportHistory(
                                    inspectionId,
                                    page + 1,
                                );
                                setHistory((current) => [...current, ...next]);
                                setPage((current) => current + 1);
                                setMore(next.length === 10);
                            } catch {
                                setError('Unable to load more history');
                            } finally {
                                setLoadingMore(false);
                            }
                        }}
                    >
                        Load older revisions
                    </Button>
                )}
                {selected && (
                    <section aria-label={`Archived revision ${selected.version}`}>
                        <p>You are viewing archived revision {selected.version}.</p>
                        <ReportDocument
                            inspectionId={inspectionId}
                            report={selected.report}
                            idPrefix={`archive-${selected.version}-`}
                        />
                    </section>
                )}
            </CardContent>
        </Card>
    );
}
