import { photoRequirements } from './package-schema';
import {
    completionIssues,
    reportFormSchema,
    type ReportFormValues,
    type ReportIssue,
} from './report-form';
import type { ReportChecklist } from './report-checklist';

export interface ReportStep {
    key: string;
    title: string;
    section?: number;
    issues: ReportIssue[];
}

export function reportSteps(values: ReportFormValues, checklist?: ReportChecklist) {
    const { content } = values;
    const steps: ReportStep[] = [
        { key: 'details', title: 'Details', issues: [] },
        { key: 'diagrams', title: 'Diagrams', issues: [] },
        ...content.sections.map((section, index) => ({
            key: 'section:' + section.id,
            title: section.title || 'Untitled section',
            section: index,
            issues: [],
        })),
        { key: 'outcome', title: 'Outcome', issues: [] },
    ];
    const final = steps[steps.length - 1];
    const add = (issue: ReportIssue) => {
        const path = issue.target ?? '';
        const section = /^content\.sections\.(\d+)/.exec(path);
        const step = section
            ? steps[2 + Number(section[1])]
            : ['mileage', 'fuelLevel'].includes(path)
              ? steps[0]
              : /^content\.(cabin|exterior|tyres|engine)/.test(path)
                ? steps[1]
                : final;
        if (!step.issues.some((item) => item.target === issue.target && issue.target))
            step.issues.push(issue);
    };
    completionIssues(values).forEach((issue) => {
        if (!checklist || issue.target !== 'report-attach') add(issue);
    });
    if (checklist) {
        const { minimum, missing } = photoRequirements(checklist, content.photos);
        if (content.photos.length < minimum)
            add({
                message: `Attach at least ${minimum} ${minimum === 1 ? 'photo' : 'photos'}. You have ${content.photos.length}.`,
                target: 'report-attach',
            });
        if (missing.length)
            add({
                message: 'Label required photos for ' + missing.join(', '),
                target: 'photo-evidence',
            });
    }
    const parsed = reportFormSchema.safeParse(values);
    if (!parsed.success)
        for (const issue of parsed.error.issues) {
            const target = issue.path.join('.');
            const field = String(issue.path[issue.path.length - 1]);
            const name = target.includes('measurements.')
                ? 'Measurement ' + field
                : field === 'title'
                  ? 'Name'
                  : field;
            add({ target, message: `${name}: ${issue.message}` });
        }
    for (const section of checklist?.sections ?? []) {
        const recorded = content.sections.find((item) => item.id === section.id);
        for (const item of section.items) {
            if (item.required && !recorded?.findings.some((f) => f.id === item.id))
                final.issues.push({
                    message: `Missing required check: ${section.title} / ${item.title}`,
                });
        }
    }
    const done = new Set(content.progress?.completed);
    const requested = steps.findIndex((step) => step.key === content.progress?.current);
    const firstOpen = steps.findIndex((step) => !done.has(step.key) || step.issues.length > 0);
    const limit = firstOpen < 0 ? steps.length - 1 : firstOpen;
    const index = requested < 0 ? 0 : Math.min(requested, limit);
    return {
        steps,
        index,
        limit,
        active: steps[index],
        completed: steps.slice(0, limit).map((step) => step.key),
    };
}
