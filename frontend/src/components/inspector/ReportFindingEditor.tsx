import { ReportDamageMap } from '@/components/reports/ReportDamageMap';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Camera, Paperclip } from 'lucide-react';
import { diagramScene, diagramTemplates } from '@/features/inspection/diagram-template';
import { useState } from 'react';
import { ExistingPhotos } from './PartPhotos';
import { ReportTextField, ReportSelect } from './ReportFields';
import { ReportFormValues, newFinding, findingSchema } from '@/features/inspection/report-form';

const choices = [
    ['excellent', 'Excellent'],
    ['good', 'Good'],
    ['fair', 'Fair'],
    ['poor', 'Poor'],
    ['not_applicable', 'N/A'],
    ['not_inspected', 'Not inspected'],
] as const;

function sectionDiagram(id: string) {
    const template = diagramTemplates.find(
        ({ kind }) =>
            id === 'section-' + (kind === 'tyres' ? 'tires' : kind === 'cabin' ? 'interior' : kind),
    );
    return template;
}
function SectionMarks({ id }: { id: string }) {
    const { getValues } = useFormContext<ReportFormValues>();
    const template = sectionDiagram(id);
    if (!template) return null;
    const marks = getValues(`content.${template.kind}`)?.marks;
    if (!marks?.length) return null;
    const { rows } = diagramScene(template, marks);
    return (
        <details className="rounded-lg border bg-muted/30 px-3 text-sm">
            <summary className="cursor-pointer py-3 font-medium">
                Diagram findings ({rows.length})
            </summary>
            <ol className="divide-y">
                {rows.map(({ part, mark, readings }) => (
                    <li key={part.id} className="break-words py-2">
                        <strong>
                            {part.number}. {part.label}
                        </strong>{' '}
                        · {[part.condition, ...mark.issues].join(' · ')}
                        {readings && <p>{readings}</p>}
                        {mark.note && <p>{mark.note}</p>}
                        {mark.photoIds.length > 0 && <p>Photos ({mark.photoIds.length})</p>}
                    </li>
                ))}
            </ol>
        </details>
    );
}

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
    const hasDiagram = !!sectionDiagram(getValues(`content.sections.${sectionIndex}.id`));
    const [expanded, setExpanded] = useState(false);
    const selected = finding.outcome === 'assessed' ? finding.condition : finding.outcome;
    function rate(value: (typeof choices)[number][0] | 'pending') {
        const options = { shouldDirty: true };
        const limited =
            value === 'not_inspected' || value === 'not_applicable' || value === 'pending';
        setValue(`${path}.outcome`, limited ? value : 'assessed', options);
        setValue(`${path}.condition`, limited ? undefined : value, options);
        if (limited) setValue(`${path}.severity`, undefined, options);
        if (value !== 'not_inspected') setValue(`${path}.reason`, undefined, options);
    }
    return (
        <article className="min-w-0 rounded-xl border bg-card px-3 py-1">
            <div className="flex items-center gap-1">
                <h3 className="min-w-0 flex-1 break-words text-sm font-semibold">
                    {finding.title || 'Finding'}
                </h3>
                {!!finding.photoIds.length && (
                    <span className="text-xs text-muted-foreground">
                        {finding.photoIds.length} linked
                    </span>
                )}
                <Button
                    type="button"
                    variant="ghost"
                    className="size-11 p-0"
                    disabled={!onPhotoAction || photos.length >= 100}
                    aria-label={`Take photo for ${finding.title}`}
                    onClick={() => onPhotoAction?.(finding.id, 'camera')}
                >
                    <Camera />
                    <span className="sr-only">Take evidence photo</span>
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    className="size-11 p-0"
                    disabled={!onPhotoAction || photos.length >= 100}
                    aria-label={`Attach photos for ${finding.title}`}
                    onClick={() => onPhotoAction?.(finding.id, 'attach')}
                >
                    <Paperclip />
                    <span className="sr-only">Attach evidence photos</span>
                </Button>
            </div>
            {!required && (
                <ReportTextField name={`${path}.title`} label="Component or finding (required)" />
            )}
            <div
                id={`${path}.outcome`}
                tabIndex={-1}
                role="group"
                aria-label={`Assessment for ${finding.title}`}
            >
                <div
                    id={`${path}.condition`}
                    tabIndex={-1}
                    className="grid grid-cols-4 gap-1 lg:grid-cols-8"
                >
                    {choices.map(([value, label]) => (
                        <Button
                            key={value}
                            type="button"
                            aria-pressed={selected === value}
                            className={`min-h-11 px-0 text-xs ${value === 'not_inspected' ? 'col-span-2' : ''}`}
                            variant={
                                selected === value
                                    ? 'default'
                                    : value.startsWith('not_')
                                      ? 'ghost'
                                      : 'outline'
                            }
                            onClick={() => rate(value)}
                        >
                            {label}
                        </Button>
                    ))}
                    <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11 px-0 text-xs"
                        aria-expanded={expanded}
                        aria-controls={`${path}.details`}
                        onClick={() => setExpanded(!expanded)}
                    >
                        {expanded ? 'Hide' : 'Details'}
                    </Button>
                </div>
            </div>
            {finding.outcome === 'not_inspected' && (
                <ReportTextField
                    name={`${path}.reason`}
                    label="Why could this item not be inspected?"
                    multiline
                />
            )}

            {!expanded &&
                (finding.severity ||
                    finding.observation ||
                    finding.recommendedAction ||
                    measurements.fields.length > 0) && (
                    <p className="pb-2 text-xs text-muted-foreground">
                        {[
                            finding.severity?.replace('_', ' '),
                            (finding.observation || finding.recommendedAction) && 'Notes',
                            measurements.fields.length > 0 && 'Measurements',
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                )}
            <div id={`${path}.details`} hidden={!expanded} className="text-sm">
                <div className="grid min-w-0 gap-4 border-t py-3">
                    {finding.outcome === 'assessed' && (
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
                    )}
                    <ReportTextField
                        name={`${path}.observation`}
                        label={
                            finding.severity === 'urgent' ? 'Observation (required)' : 'Observation'
                        }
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
                    {(!hasDiagram || !required || finding.location || finding.damageLocation) && (
                        <>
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
                                        setValue(`${path}.damageLocation`, point, {
                                            shouldDirty: true,
                                        })
                                    }
                                />
                                {finding.damageLocation && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            setValue(`${path}.damageLocation`, undefined, {
                                                shouldDirty: true,
                                            })
                                        }
                                    >
                                        Clear damage marker
                                    </Button>
                                )}
                            </details>
                        </>
                    )}
                    {expanded && (
                        <ExistingPhotos
                            photos={photos}
                            selected={finding.photoIds}
                            toggle={(id) => {
                                const ids = getValues(`${path}.photoIds`);
                                setValue(
                                    `${path}.photoIds`,
                                    ids.includes(id)
                                        ? ids.filter((other) => other !== id)
                                        : [...ids, id],
                                    { shouldDirty: true },
                                );
                            }}
                        />
                    )}
                    <div className="flex flex-wrap gap-2">
                        {selected !== 'pending' && (
                            <Button type="button" variant="outline" onClick={() => rate('pending')}>
                                Reset assessment
                            </Button>
                        )}
                        {!required && (
                            <Button type="button" variant="outline" onClick={remove}>
                                Remove finding
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </article>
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
    const section = useWatch({ control, name: `content.sections.${index}` as const });
    const fixed = section.findings.some((f) => requiredIds.includes(f.id));
    const checked = section.findings.filter(
        (f) => f.outcome !== 'pending' && findingSchema.safeParse(f).success,
    ).length;
    const findings = useFieldArray({
        control,
        name: `content.sections.${index}.findings`,
        keyName: 'fieldKey',
    });
    return (
        <section
            id={`edit-section-${index}`}
            className="flex min-w-0 scroll-mt-4 flex-col gap-2"
            aria-label={`Inspection section ${index + 1}`}
        >
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{section.title || 'Checklist'}</h2>
                <span className="shrink-0 text-sm tabular-nums">
                    {checked} / {section.findings.length} checked
                </span>
            </div>
            <SectionMarks id={section.id} />
            {!fixed && (
                <ReportTextField
                    name={`content.sections.${index}.title`}
                    label={`Section ${index + 1}`}
                />
            )}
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
                    onClick={() =>
                        findings.append(newFinding(''), {
                            focusName: `content.sections.${index}.findings.${findings.fields.length}.title`,
                        })
                    }
                >
                    Add finding
                </Button>
                {!fixed && (
                    <Button type="button" variant="outline" onClick={remove}>
                        Remove section
                    </Button>
                )}
            </div>
        </section>
    );
}
