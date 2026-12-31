import { Plus, Trash2 } from 'lucide-react';
import type { ChecklistProps } from '@/components/inspector/ChecklistEditor';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { photoRequirements } from '@/features/inspection/package-schema';

export function PhotoGuide({ value, onChange }: ChecklistProps) {
    const views = value.suggestedPhotos;
    const required = value.requiredPhotos ?? [];
    const { minimum } = photoRequirements(value, []);
    function change(index: number, name: string | null) {
        const old = views[index];
        onChange({
            ...value,
            suggestedPhotos: views.flatMap((v, i) =>
                index !== i ? [v] : name === null ? [] : [name],
            ),
            requiredPhotos: required.flatMap((view) =>
                view !== old ? [view] : name === null ? [] : [name],
            ),
        });
    }
    return (
        <fieldset className="flex min-w-0 flex-col gap-4">
            <Label htmlFor="minimum-photos">Minimum photos per inspection</Label>
            <Input
                className="max-w-40"
                id="minimum-photos"
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                value={value.minimumPhotos === 0 ? '' : (value.minimumPhotos ?? 1)}
                onChange={(e) => onChange({ ...value, minimumPhotos: Number(e.target.value) })}
            />
            <p className="text-sm text-muted-foreground">
                Each required view needs a separately labelled photo. Other views are suggestions.
                Video clips are optional and do not count toward the minimum.
            </p>
            <strong className="text-sm">
                {required.length} required views · {minimum} photos minimum
            </strong>
            <div className="grid gap-x-6 gap-y-2 xl:grid-cols-2">
                {views.map((shot, i) => (
                    <div
                        key={i}
                        className="flex min-w-0 flex-wrap items-center gap-3 border-t pt-2"
                    >
                        <Input
                            className="min-w-32 flex-1"
                            aria-label={`Photo view ${i + 1}`}
                            placeholder="Photo view"
                            maxLength={160}
                            value={shot}
                            aria-invalid={
                                !shot.trim() ||
                                views.some(
                                    (v, index) =>
                                        index !== i &&
                                        v.trim().toLowerCase() === shot.trim().toLowerCase(),
                                )
                            }
                            onChange={(e) => change(i, e.target.value)}
                        />
                        <Label className="flex items-center gap-2">
                            <Checkbox
                                aria-label={`Require photo ${i + 1}`}
                                disabled={!shot.trim()}
                                checked={required.includes(shot)}
                                onCheckedChange={(checked) =>
                                    onChange({
                                        ...value,
                                        requiredPhotos: checked
                                            ? [...required, shot]
                                            : required.filter((v) => v !== shot),
                                    })
                                }
                            />
                            Required
                        </Label>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove view ${i + 1}`}
                            onClick={() => change(i, null)}
                        >
                            <Trash2 />
                        </Button>
                    </div>
                ))}
            </div>
            <Button
                type="button"
                variant="outline"
                disabled={views.length >= 30 || views.some((v) => !v.trim())}
                onClick={() => onChange({ ...value, suggestedPhotos: [...views, ''] })}
            >
                <Plus data-icon="inline-start" />
                Add photo view
            </Button>
        </fieldset>
    );
}
