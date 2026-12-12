import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InspectionService } from '@/services/inspection.service';
import type { IInspectionReport } from '@/features/inspection/types';
const schema = z.object({ reason: z.string().trim().min(1, 'Explain the correction').max(2000) });
export function ReportCorrection({
    inspectionId,
    version,
    onStarted,
}: {
    inspectionId: string;
    version: number;
    onStarted: (report: IInspectionReport) => void;
}) {
    const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
    const [error, setError] = useState('');
    return (
        <Card>
            <CardHeader>
                <CardTitle>Correct this report</CardTitle>
            </CardHeader>
            <CardContent>
                <p>
                    The published report stays available while you prepare a correction. Previous
                    revisions remain in history.
                </p>
                <form
                    className="flex flex-col gap-3"
                    onSubmit={form.handleSubmit(async (values) => {
                        setError('');
                        try {
                            onStarted(
                                await InspectionService.startReportRevision(
                                    inspectionId,
                                    version,
                                    values.reason,
                                ),
                            );
                        } catch {
                            setError('Unable to start a correction. Reload and try again.');
                        }
                    })}
                >
                    <Label htmlFor="correction-reason">Reason for correction</Label>
                    <Input
                        id="correction-reason"
                        {...form.register('reason')}
                        aria-invalid={!!form.formState.errors.reason}
                    />
                    {form.formState.errors.reason && (
                        <p role="alert">{form.formState.errors.reason.message}</p>
                    )}
                    {error && <p role="alert">{error}</p>}
                    <Button disabled={form.formState.isSubmitting}>Start correction draft</Button>
                </form>
            </CardContent>
        </Card>
    );
}
