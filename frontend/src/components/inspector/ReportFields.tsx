import { useFormContext, Controller, FieldPath } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectGroup,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { ReportFormValues } from '@/features/inspection/report-form';

export function ReportTextField({
    name,
    label,
    multiline = false,
    type = 'text',
}: {
    name: FieldPath<ReportFormValues>;
    label: string;
    multiline?: boolean;
    type?: string;
}) {
    const { control } = useFormContext<ReportFormValues>();
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <div className="flex flex-col gap-2">
                    <Label htmlFor={name}>{label}</Label>
                    {multiline ? (
                        <Textarea
                            id={name}
                            {...field}
                            value={String(
                                typeof field.value === 'number' && Number.isNaN(field.value)
                                    ? ''
                                    : (field.value ?? ''),
                            )}
                            aria-invalid={!!fieldState.error}
                            aria-describedby={fieldState.error ? `${name}-error` : undefined}
                        />
                    ) : (
                        <Input
                            id={name}
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            type={type}
                            value={String(
                                typeof field.value === 'number' && Number.isNaN(field.value)
                                    ? ''
                                    : (field.value ?? ''),
                            )}
                            onChange={(event) =>
                                field.onChange(
                                    type === 'number'
                                        ? event.target.value === ''
                                            ? undefined
                                            : Number(event.target.value)
                                        : event.target.value,
                                )
                            }
                            aria-invalid={!!fieldState.error}
                        />
                    )}
                    {fieldState.error && (
                        <p id={`${name}-error`} role="alert">
                            {fieldState.error.message}
                        </p>
                    )}
                </div>
            )}
        />
    );
}

export function ReportSelect({
    name,
    label,
    options,
    onSelected,
}: {
    name: FieldPath<ReportFormValues>;
    label: string;
    options: [string, string][];
    onSelected?: (value: string) => void;
}) {
    const { control } = useFormContext<ReportFormValues>();
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <div className="flex flex-col gap-2">
                    <Label htmlFor={name}>{label}</Label>
                    <Select
                        value={field.value === undefined ? '' : String(field.value)}
                        onValueChange={(value) => {
                            field.onChange(name === 'passedInspection' ? value === 'true' : value);
                            onSelected?.(value);
                        }}
                    >
                        <SelectTrigger
                            id={name}
                            onBlur={field.onBlur}
                            ref={field.ref}
                            aria-invalid={!!fieldState.error}
                        >
                            <SelectValue placeholder="Choose an option" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {options.map(([value, title]) => (
                                    <SelectItem key={value} value={value}>
                                        {title}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    {fieldState.error && <p role="alert">{fieldState.error.message}</p>}
                </div>
            )}
        />
    );
}
