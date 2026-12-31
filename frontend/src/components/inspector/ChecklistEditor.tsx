import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { defaultChecklist, type ReportChecklist } from '@/features/inspection/report-checklist';

type Section = ReportChecklist['sections'][number];
type Check = Section['items'][number];
export type ChecklistProps = { value: ReportChecklist; onChange: (next: ReportChecklist) => void };
const emptyCheck = (): Check => ({ id: crypto.randomUUID(), title: '', required: true });
const standard = defaultChecklist();
function move<T>(list: T[], index: number, offset: number) {
    const next = list.slice();
    const [entry] = next.splice(index, 1);
    next.splice(index + offset, 0, entry);
    return next;
}

function OrderButtons({
    index,
    count,
    label,
    change,
    remove,
}: {
    index: number;
    count: number;
    label: string;
    change: (offset: number) => void;
    remove: () => void;
}) {
    return (
        <div className="flex items-center">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={index === 0}
                aria-label={`Move ${label} up`}
                onClick={() => change(-1)}
            >
                <ArrowUp />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={index === count - 1}
                aria-label={`Move ${label} down`}
                onClick={() => change(1)}
            >
                <ArrowDown />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={count === 1}
                aria-label={`Remove ${label}`}
                onClick={remove}
            >
                <Trash2 />
            </Button>
        </div>
    );
}

export function ChecklistEditor({ value, onChange }: ChecklistProps) {
    const { sections } = value;
    const [selected, setSelected] = useState(sections[0].id);
    const section = sections.find((s) => s.id === selected) ?? sections[0];
    const index = sections.indexOf(section);
    const available = standard.sections.filter((s) => !sections.some((item) => item.id === s.id));
    const change = (sections: Section[]) => onChange({ ...value, sections });
    function patch(fields: Partial<Section>) {
        change(sections.map((s) => (s === section ? { ...section, ...fields } : s)));
    }
    function itemChange(item: Check, fields: Partial<Check>) {
        patch({ items: section.items.map((i) => (i === item ? { ...item, ...fields } : i)) });
    }
    function append(next: Section) {
        change([...sections, next]);
        setSelected(next.id);
    }
    function remove() {
        if (
            !window.confirm(
                `Remove ${section.title || 'this section'} and its ${section.items.length} checks?`,
            )
        )
            return;
        change(sections.filter((s) => s !== section));
        setSelected((sections[index + 1] ?? sections[index - 1]).id);
    }
    function reset(blank: boolean) {
        if (
            !window.confirm(
                'Replace the current sections and checks? Photo settings will stay the same.',
            )
        )
            return;
        const next = blank
            ? [{ id: crypto.randomUUID(), title: '', items: [emptyCheck()] }]
            : standard.sections;
        change(next);
        setSelected(next[0].id);
    }
    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                    Required checks need a result or a documented limitation. Inspectors can remove
                    optional checks.
                </p>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => reset(false)}>
                        Restore 45 checks
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => reset(true)}>
                        Start blank
                    </Button>
                </div>
            </div>
            <div className="grid min-w-0 gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
                <nav aria-label="Checklist sections" className="flex min-w-0 flex-col gap-1">
                    <div className="flex max-h-52 flex-col gap-1 overflow-auto lg:max-h-[55vh]">
                        {sections.map((s, i) => (
                            <Button
                                type="button"
                                key={s.id}
                                variant={s === section ? 'secondary' : 'ghost'}
                                aria-pressed={s === section}
                                className="min-h-10 shrink-0 justify-start"
                                onClick={() => setSelected(s.id)}
                            >
                                <span className="text-muted-foreground">{i + 1}</span>
                                <span className="truncate">{s.title || 'Untitled section'}</span>
                                <Badge
                                    variant={
                                        s.title.trim() && s.items.every((item) => item.title.trim())
                                            ? 'outline'
                                            : 'destructive'
                                    }
                                    className="ml-auto"
                                >
                                    {s.items.length}
                                </Badge>
                            </Button>
                        ))}
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={sections.length >= 30}
                        onClick={() =>
                            append({ id: crypto.randomUUID(), title: '', items: [emptyCheck()] })
                        }
                    >
                        <Plus data-icon="inline-start" />
                        Add section
                    </Button>
                    {!!available.length && (
                        <Select
                            value=""
                            disabled={sections.length >= 30}
                            onValueChange={(id) => append(available.find((s) => s.id === id)!)}
                        >
                            <SelectTrigger aria-label="Add standard section">
                                <SelectValue placeholder="Add standard section" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {available.map((s) => (
                                        <SelectItem key={s.id} value={s.id}>
                                            {s.title}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    )}
                </nav>
                <fieldset key={section.id} className="flex min-w-0 flex-col gap-3">
                    <div className="flex flex-wrap items-end gap-2">
                        <div className="flex min-w-40 flex-1 flex-col gap-2">
                            <Label htmlFor="section-title">Section name</Label>
                            <Input
                                id="section-title"
                                maxLength={160}
                                aria-invalid={!section.title.trim()}
                                value={section.title}
                                onChange={(e) => patch({ title: e.target.value })}
                            />
                        </div>
                        <OrderButtons
                            label="section"
                            index={index}
                            count={sections.length}
                            change={(by) => change(move(sections, index, by))}
                            remove={remove}
                        />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm">{section.items.length} checks</strong>
                        <div className="flex gap-1">
                            {[true, false].map((required) => (
                                <Button
                                    key={String(required)}
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                        patch({
                                            items: section.items.map((i) => ({ ...i, required })),
                                        })
                                    }
                                >
                                    {required ? 'Require all' : 'Make optional'}
                                </Button>
                            ))}
                        </div>
                    </div>
                    {section.items.map((item, i) => (
                        <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"
                        >
                            <Input
                                className="min-w-36 flex-1 basis-full sm:basis-40"
                                maxLength={160}
                                aria-label={`Check ${i + 1} name`}
                                aria-invalid={!item.title.trim()}
                                placeholder="Check name"
                                value={item.title}
                                onChange={(e) => itemChange(item, { title: e.target.value })}
                            />
                            <Label className="flex items-center gap-2">
                                <Checkbox
                                    checked={item.required}
                                    aria-label={`Require check ${i + 1}`}
                                    onCheckedChange={(v) =>
                                        itemChange(item, { required: v === true })
                                    }
                                />
                                Required
                            </Label>
                            <OrderButtons
                                label={`check ${i + 1}`}
                                index={i}
                                count={section.items.length}
                                change={(by) => patch({ items: move(section.items, i, by) })}
                                remove={() =>
                                    patch({
                                        items: section.items.filter((check) => check !== item),
                                    })
                                }
                            />
                        </div>
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        disabled={section.items.length >= 100}
                        onClick={() => patch({ items: [...section.items, emptyCheck()] })}
                    >
                        <Plus data-icon="inline-start" />
                        Add check
                    </Button>
                </fieldset>
            </div>
        </div>
    );
}
