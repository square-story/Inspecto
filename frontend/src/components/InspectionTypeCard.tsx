import { Camera, Check, Clock3, ListChecks } from 'lucide-react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { defaultChecklist, type ReportChecklist } from '@/features/inspection/report-checklist';
import { photoRequirements } from '@/features/inspection/package-schema';
import type { InspectionType } from '@/features/inspectionType/inspectionTypeSlice';

export type PackageDetails = Omit<InspectionType, '_id' | 'createdAt' | 'updatedAt'>;
export const rupees = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
    }).format(amount);

export function PackagePreview({ type }: { type: PackageDetails }) {
    const checklist: ReportChecklist = type.reportChecklist ?? defaultChecklist();
    const { minimum } = photoRequirements(checklist, []);
    const checks = checklist.sections.flatMap((section) => section.items);
    const required = checks.filter((item) => item.required).length;
    return (
        <div className="flex min-w-0 flex-col gap-4 text-sm [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h3 className="text-lg font-semibold">{type.name || 'Inspection name'}</h3>
                    <p className="mt-1 flex items-center gap-1 text-muted-foreground">
                        <Clock3 size={15} />
                        {type.duration || 'Estimated duration'}
                    </p>
                </div>
                <div>
                    <strong className="text-xl tabular-nums">
                        {rupees(type.price + type.platformFee)}
                    </strong>
                    <p className="text-xs text-muted-foreground">
                        Includes {rupees(type.platformFee)} platform fee
                    </p>
                </div>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 border-y py-3 font-medium">
                <span className="flex items-center gap-1.5">
                    <ListChecks size={16} />
                    {required} required checks
                    {checks.length > required && ` · ${checks.length - required} optional`}
                </span>
                <span className="flex items-center gap-1.5">
                    <Camera size={16} />
                    {minimum}+ {minimum === 1 ? 'photo' : 'photos'}
                </span>
            </div>
            <ul className="flex flex-col gap-1.5">
                {type.features.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2">
                        <Check size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                        {feature}
                    </li>
                ))}
            </ul>
            {checklist.coverageNotes && (
                <p className="whitespace-pre-line rounded-lg bg-muted p-3">
                    {checklist.coverageNotes}
                </p>
            )}
            <details onClick={(event) => event.stopPropagation()}>
                <summary className="cursor-pointer font-medium underline-offset-4 hover:underline">
                    View coverage · {checklist.sections.length} sections
                </summary>
                <p className="mt-3 text-xs text-muted-foreground">
                    Inspectors document any checks they cannot perform.
                </p>
                {checklist.sections.map((section) => (
                    <div key={section.id} className="mt-3">
                        <strong>{section.title}</strong>
                        <p className="text-muted-foreground">
                            {section.items
                                .map((item) => item.title + (item.required ? '' : ' (optional)'))
                                .join(' · ')}
                        </p>
                    </div>
                ))}
                {!!checklist.requiredPhotos?.length && (
                    <p className="mt-3">
                        <strong>Required photos</strong> · {checklist.requiredPhotos.join(', ')}
                    </p>
                )}
            </details>
        </div>
    );
}
export function InspectionTypeCard({
    type,
    selected,
    onSelect,
}: {
    type: InspectionType;
    selected: boolean;
    onSelect: (id: string) => void;
}) {
    return (
        <Card
            className={`flex min-w-0 cursor-pointer flex-col gap-4 p-4 transition-shadow ${selected ? 'ring-2 ring-primary' : 'hover:shadow-md'}`}
            onClick={() => onSelect(type._id)}
        >
            <PackagePreview type={type} />
            <Button
                type="button"
                variant={selected ? 'default' : 'outline'}
                aria-pressed={selected}
                aria-label={`Select ${type.name}`}
            >
                {selected ? 'Selected' : 'Choose inspection'}
            </Button>
        </Card>
    );
}
