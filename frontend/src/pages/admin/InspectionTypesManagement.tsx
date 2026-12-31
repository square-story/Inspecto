import { rupees } from '@/features/inspectionType/price';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { Copy, Pencil, Plus, Trash2, Clock3, ListChecks, Camera } from 'lucide-react';
import type { AppDispatch, RootState } from '@/store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardFooter,
    CardDescription,
} from '@/components/ui/card';
import { InspectionTypeEditor } from '@/components/admin/InspectionTypeEditor';
import type { PackageDetails } from '@/components/InspectionTypeCard';
import { defaultChecklist } from '@/features/inspection/report-checklist';
import { photoRequirements } from '@/features/inspection/package-schema';
import {
    createInspectionType,
    updateInspectionType,
    deleteInspectionType,
    featchAllInspectionTypes,
    type InspectionType,
} from '@/features/inspectionType/inspectionTypeSlice';

type Editor = { source?: InspectionType; copy?: boolean };

export default function InspectionTypesManagement() {
    const dispatch = useDispatch<AppDispatch>();
    const {
        inspectionTypes: types,
        loading,
        error,
    } = useSelector((state: RootState) => state.inspectionType);
    const [editor, setEditor] = useState<Editor>();
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('All');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        void dispatch(featchAllInspectionTypes());
    }, [dispatch]);
    const visible = types.filter(
        (t) =>
            (filter === 'All' || t.isActive === (filter === 'Active')) &&
            [t.name, ...t.features].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
    );
    const active = types.filter((t) => t.isActive).length;
    async function save(data: PackageDetails) {
        if (editor?.source && !editor.copy) {
            const current = editor.source;
            await dispatch(
                updateInspectionType({
                    id: current._id,
                    data: { ...data, expectedUpdatedAt: current.updatedAt },
                }),
            ).unwrap();
        } else await dispatch(createInspectionType(data)).unwrap();
        setEditor(undefined);
        setFilter('All');
        setQuery('');
        toast.success(data.isActive ? 'Saved and available for booking' : 'Saved as inactive');
    }
    async function change(type: InspectionType, action: 'status' | 'delete') {
        if (
            action === 'delete' &&
            !window.confirm(
                `Delete ${type.name}? This cannot be undone. Deactivate it instead to keep it in your catalogue.`,
            )
        )
            return;
        setBusy(true);
        try {
            if (action === 'delete') await dispatch(deleteInspectionType(type._id)).unwrap();
            else
                await dispatch(
                    updateInspectionType({
                        id: type._id,
                        data: { isActive: !type.isActive, expectedUpdatedAt: type.updatedAt },
                    }),
                ).unwrap();
            toast.success(
                action === 'delete'
                    ? 'Inspection type deleted'
                    : type.isActive
                      ? 'Hidden from new bookings'
                      : 'Available for new bookings',
            );
        } catch (reason) {
            toast.error(typeof reason === 'string' ? reason : 'Update failed. Try again.');
            void dispatch(featchAllInspectionTypes());
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-8">
            {editor ? (
                <InspectionTypeEditor
                    {...editor}
                    onSave={save}
                    onClose={() => setEditor(undefined)}
                />
            ) : (
                <>
                    <header className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-col gap-1">
                            <h1 className="text-3xl font-bold tracking-tight">Inspection types</h1>
                            <p className="text-sm text-muted-foreground">
                                Set booking prices, inspection steps and photo requirements.
                            </p>
                        </div>
                        <Button disabled={busy || loading} onClick={() => setEditor({})}>
                            <Plus data-icon="inline-start" />
                            New inspection type
                        </Button>
                    </header>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Input
                            aria-label="Search inspection types"
                            className="max-w-sm"
                            value={query}
                            placeholder="Search names or highlights"
                            onChange={(e) => setQuery(e.target.value)}
                        />
                        <div className="flex flex-wrap gap-1">
                            {['All', 'Active', 'Inactive'].map((name, index) => (
                                <Button
                                    key={name}
                                    size="sm"
                                    variant={name === filter ? 'secondary' : 'ghost'}
                                    aria-pressed={filter === name}
                                    onClick={() => setFilter(name)}
                                >
                                    {name} {[types.length, active, types.length - active][index]}
                                </Button>
                            ))}
                        </div>
                    </div>
                    {loading ? (
                        <Skeleton className="h-40" />
                    ) : error ? (
                        <Alert variant="destructive">
                            <AlertDescription>
                                {error}{' '}
                                <Button
                                    variant="outline"
                                    onClick={() => dispatch(featchAllInspectionTypes())}
                                >
                                    Retry
                                </Button>
                            </AlertDescription>
                        </Alert>
                    ) : !visible.length ? (
                        <Alert>
                            <AlertDescription>
                                {types.length
                                    ? 'No matches. Try a different search or filter.'
                                    : 'Create your first type to set the customer price and inspector checklist.'}
                            </AlertDescription>
                        </Alert>
                    ) : (
                        <div className="grid gap-4 lg:grid-cols-2">
                            {visible.map((type) => {
                                const checklist = type.reportChecklist ?? defaultChecklist();
                                const checks = checklist.sections.flatMap((s) => s.items);
                                const { minimum } = photoRequirements(checklist, []);
                                return (
                                    <Card key={type._id} className="flex min-w-0 flex-col">
                                        <CardHeader>
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <Badge
                                                    variant={
                                                        type.isActive ? 'default' : 'secondary'
                                                    }
                                                >
                                                    {type.isActive ? 'Active' : 'Inactive'}
                                                </Badge>
                                                <Label className="flex items-center gap-2">
                                                    Bookable
                                                    <Switch
                                                        aria-label={`Accept bookings for ${type.name}`}
                                                        disabled={busy}
                                                        checked={type.isActive}
                                                        onCheckedChange={() =>
                                                            change(type, 'status')
                                                        }
                                                    />
                                                </Label>
                                            </div>
                                            <CardTitle className="break-words pt-2">
                                                {type.name}
                                            </CardTitle>
                                            <CardDescription>
                                                {rupees(type.price)} inspector +{' '}
                                                {rupees(type.platformFee)} platform
                                            </CardDescription>
                                            <strong className="text-2xl tabular-nums">
                                                {rupees(type.price + type.platformFee)}
                                            </strong>
                                        </CardHeader>
                                        <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                                            <div className="flex flex-wrap gap-4">
                                                <span className="flex items-center gap-1">
                                                    <Clock3 size={16} />
                                                    {type.duration}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <ListChecks size={16} />
                                                    {checklist.sections.length} sections ·{' '}
                                                    {checks.length} checks
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <Camera size={16} />
                                                    {minimum}+ photos
                                                </span>
                                            </div>
                                            <p className="line-clamp-2 break-words text-muted-foreground">
                                                {type.features.join(' · ')}
                                            </p>
                                        </CardContent>
                                        <CardFooter className="flex flex-wrap gap-2">
                                            <Button
                                                disabled={busy}
                                                onClick={() => setEditor({ source: type })}
                                            >
                                                <Pencil data-icon="inline-start" />
                                                Edit
                                            </Button>
                                            <Button
                                                disabled={busy}
                                                variant="outline"
                                                onClick={() =>
                                                    setEditor({ source: type, copy: true })
                                                }
                                            >
                                                <Copy data-icon="inline-start" />
                                                Duplicate
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="ml-auto"
                                                disabled={busy}
                                                aria-label={`Delete ${type.name}`}
                                                onClick={() => change(type, 'delete')}
                                            >
                                                <Trash2 />
                                            </Button>
                                        </CardFooter>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
