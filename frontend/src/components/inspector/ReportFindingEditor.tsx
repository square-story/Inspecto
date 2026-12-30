import { ReportDamageMap } from '@/components/reports/ReportDamageMap';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ReportTextField, ReportSelect } from './ReportFields';
import { ReportFormValues, newFinding } from '@/features/inspection/report-form';

function Finding({
    sectionIndex,
    index,
    remove,
    required,
    onPhotoAction,
}: {
    onPhotoAction?: (findingId: string, mode: 'camera' | 'attach') => void;
    sectionIndex: number;
    index: number;
    remove: () => void;
    required: boolean;
}) {
    const { control, setValue, getValues } = useFormContext<ReportFormValues>();
    const path = `content.sections.${sectionIndex}.findings.${index}` as const;
    const finding = useWatch({ control, name: path });
    const photos = useWatch({ control, name: 'content.photos' });
    const measurements = useFieldArray({
        control,
        name: `${path}.measurements`,
        keyName: 'fieldKey',
    });
    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    {finding.title || 'Finding'}
                    {required ? ' (required check)' : ''}
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                <ReportTextField name={`${path}.title`} label="Component or finding (required)" />
                <ReportTextField name={`${path}.location`} label="Vehicle location" />
                <details>
                    <summary>Mark damage location (optional)</summary>
                    <ReportDamageMap
                        markers={
                            finding.damageLocation
                                ? [
                                      {
                                          id: finding.id,
                                          title: finding.title,
                                          ...finding.damageLocation,
                                      },
                                  ]
                                : []
                        }
                        onPlace={(point) =>
                            setValue(`${path}.damageLocation`, point, { shouldDirty: true })
                        }
                    />
                    {finding.damageLocation && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                setValue(`${path}.damageLocation`, undefined, { shouldDirty: true })
                            }
                        >
                            Clear damage marker
                        </Button>
                    )}
                </details>
                <ReportSelect
                    name={`${path}.outcome`}
                    label="Assessment (required)"
                    options={[
                        ['pending', 'Not assessed yet'],
                        ['assessed', 'Assessed'],
                        ['not_inspected', 'Not inspected'],
                        ['not_applicable', 'Not applicable'],
                    ]}
                    onSelected={(value) => {
                        if (value !== 'assessed') {
                            setValue(`${path}.condition`, undefined);
                            setValue(`${path}.severity`, undefined);
                        }
                    }}
                />
                {finding.outcome === 'assessed' && (
                    <>
                        <ReportSelect
                            name={`${path}.condition`}
                            label="Condition (required)"
                            options={['excellent', 'good', 'fair', 'poor'].map((value) => [
                                value,
                                value,
                            ])}
                        />
                        <ReportSelect
                            name={`${path}.severity`}
                            label="Action priority (optional)"
                            options={[
                                ['none', 'No action priority'],
                                ['urgent', 'Urgent'],
                                ['repair_soon', 'Repair soon'],
                                ['monitor', 'Monitor'],
                            ]}
                            onSelected={(value) => {
                                if (value === 'none') setValue(`${path}.severity`, undefined);
                            }}
                        />
                    </>
                )}
                {finding.outcome === 'not_inspected' && (
                    <ReportTextField
                        name={`${path}.reason`}
                        label="Why could this item not be inspected?"
                        multiline
                    />
                )}
                <ReportTextField
                    name={`${path}.observation`}
                    label={finding.severity === 'urgent' ? 'Observation (required)' : 'Observation'}
                    multiline
                />
                <ReportTextField
                    name={`${path}.recommendedAction`}
                    label={
                        finding.severity === 'urgent'
                            ? 'Recommended action (required)'
                            : 'Recommended action'
                    }
                    multiline
                />
                <fieldset className="flex flex-col gap-3">
                    <legend>Measurements</legend>
                    {measurements.fields.map((measurement, measurementIndex) => (
                        <div key={measurement.fieldKey} className="grid gap-3 sm:grid-cols-4">
                            <ReportTextField
                                name={`${path}.measurements.${measurementIndex}.label`}
                                label="Measurement"
                            />
                            <ReportTextField
                                name={`${path}.measurements.${measurementIndex}.value`}
                                label="Value"
                                type="number"
                            />
                            <ReportTextField
                                name={`${path}.measurements.${measurementIndex}.unit`}
                                label="Unit"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => measurements.remove(measurementIndex)}
                            >
                                Remove measurement
                            </Button>
                        </div>
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        disabled={measurements.fields.length >= 50}
                        onClick={() =>
                            measurements.append({
                                id: crypto.randomUUID(),
                                label: 'Measurement',
                                value: Number.NaN,
                                unit: 'mm',
                            })
                        }
                    >
                        Add measurement
                    </Button>
                </fieldset>
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onPhotoAction?.(finding.id, 'camera')}
                    >
                        Take evidence photo
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onPhotoAction?.(finding.id, 'attach')}
                    >
                        Attach evidence photos
                    </Button>
                </div>
                {photos.length > 0 && (
                    <fieldset className="flex flex-col gap-3">
                        <legend>Link photo evidence</legend>
                        {photos.map((photo, photoIndex) => (
                            <div key={photo.id} className="flex items-center gap-2">
                                <Checkbox
                                    id={`${finding.id}-${photo.id}`}
                                    checked={finding.photoIds.includes(photo.id)}
                                    onCheckedChange={(checked) => {
                                        const ids = getValues(`${path}.photoIds`);
                                        setValue(
                                            `${path}.photoIds`,
                                            checked
                                                ? [...ids, photo.id]
                                                : ids.filter((id) => id !== photo.id),
                                            { shouldDirty: true },
                                        );
                                    }}
                                />
                                <Label htmlFor={`${finding.id}-${photo.id}`}>
                                    Photo {photoIndex + 1}: {photo.caption || 'No caption'}
                                </Label>
                            </div>
                        ))}
                    </fieldset>
                )}
            </CardContent>
            <CardFooter>
                <Button type="button" variant="outline" disabled={required} onClick={remove}>
                    Remove finding
                </Button>
            </CardFooter>
        </Card>
    );
}
export function ReportSectionEditor({
    index,
    remove,
    requiredIds = [],
    onPhotoAction,
}: {
    onPhotoAction?: (findingId: string, mode: 'camera' | 'attach') => void;
    index: number;
    remove: () => void;
    requiredIds?: string[];
}) {
    const { control } = useFormContext<ReportFormValues>();
    const findings = useFieldArray({
        control,
        name: `content.sections.${index}.findings`,
        keyName: 'fieldKey',
    });
    return (
        <section
            id={`edit-section-${index}`}
            className="flex scroll-mt-4 flex-col gap-4"
            aria-label={`Inspection section ${index + 1}`}
        >
            <ReportTextField
                name={`content.sections.${index}.title`}
                label={`Section ${index + 1}`}
            />
            {findings.fields.map((finding, findingIndex) => (
                <Finding
                    key={finding.fieldKey}
                    sectionIndex={index}
                    index={findingIndex}
                    onPhotoAction={onPhotoAction}
                    required={requiredIds.includes(finding.id)}
                    remove={() => findings.remove(findingIndex)}
                />
            ))}
            <div className="flex flex-wrap gap-3">
                <Button
                    type="button"
                    variant="outline"
                    disabled={findings.fields.length >= 100}
                    onClick={() => findings.append(newFinding())}
                >
                    Add finding
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={findings.fields.some((finding) => requiredIds.includes(finding.id))}
                    onClick={remove}
                >
                    Remove section
                </Button>
            </div>
        </section>
    );
}
