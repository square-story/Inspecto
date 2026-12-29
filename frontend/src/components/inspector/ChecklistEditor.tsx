import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ReportChecklist, defaultChecklist } from '@/features/inspection/report-checklist';
export function ChecklistEditor({
    value,
    onChange,
}: {
    value?: ReportChecklist;
    onChange: (value: ReportChecklist) => void;
}) {
    const checklist = value ?? defaultChecklist();
    function updateSection(index: number, change: Partial<ReportChecklist['sections'][number]>) {
        onChange({
            ...checklist,
            sections: checklist.sections.map((section, i) =>
                i === index ? { ...section, ...change } : section,
            ),
        });
    }
    return (
        <fieldset className="flex flex-col gap-4">
            <legend>Report checklist</legend>
            <p>
                Required checks must be assessed or have an inspection limitation recorded. Changes
                apply to future bookings.
            </p>
            {checklist.sections.map((section, index) => (
                <fieldset key={section.id} className="flex flex-col gap-3 rounded-md border p-3">
                    <legend>Section {index + 1}</legend>
                    <Label htmlFor={`checklist-${section.id}`}>Section name</Label>
                    <Input
                        id={`checklist-${section.id}`}
                        value={section.title}
                        onChange={(event) => updateSection(index, { title: event.target.value })}
                    />
                    {section.items.map((item, itemIndex) => (
                        <div key={item.id} className="flex flex-col gap-2">
                            <Label htmlFor={`checklist-${item.id}`}>Check name</Label>
                            <Input
                                id={`checklist-${item.id}`}
                                value={item.title}
                                onChange={(event) =>
                                    updateSection(index, {
                                        items: section.items.map((entry, i) =>
                                            i === itemIndex
                                                ? { ...entry, title: event.target.value }
                                                : entry,
                                        ),
                                    })
                                }
                            />
                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id={`required-${item.id}`}
                                    checked={item.required}
                                    onCheckedChange={(checked) =>
                                        updateSection(index, {
                                            items: section.items.map((entry, i) =>
                                                i === itemIndex
                                                    ? { ...entry, required: checked === true }
                                                    : entry,
                                            ),
                                        })
                                    }
                                />
                                <Label htmlFor={`required-${item.id}`}>Required check</Label>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={section.items.length === 1}
                                onClick={() =>
                                    updateSection(index, {
                                        items: section.items.filter(
                                            (entry) => entry.id !== item.id,
                                        ),
                                    })
                                }
                            >
                                Remove check
                            </Button>
                        </div>
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        disabled={section.items.length >= 100}
                        onClick={() =>
                            updateSection(index, {
                                items: [
                                    ...section.items,
                                    { id: crypto.randomUUID(), title: 'New check', required: true },
                                ],
                            })
                        }
                    >
                        Add check
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={checklist.sections.length === 1}
                        onClick={() =>
                            onChange({
                                ...checklist,
                                sections: checklist.sections.filter(
                                    (entry) => entry.id !== section.id,
                                ),
                            })
                        }
                    >
                        Remove section
                    </Button>
                </fieldset>
            ))}
            <Button
                type="button"
                variant="outline"
                disabled={checklist.sections.length >= 30}
                onClick={() =>
                    onChange({
                        ...checklist,
                        sections: [
                            ...checklist.sections,
                            {
                                id: crypto.randomUUID(),
                                title: 'New section',
                                items: [
                                    { id: crypto.randomUUID(), title: 'New check', required: true },
                                ],
                            },
                        ],
                    })
                }
            >
                Add checklist section
            </Button>
        </fieldset>
    );
}
