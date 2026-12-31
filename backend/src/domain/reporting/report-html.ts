import { renderDiagram } from './diagram-html';
import { reportDiagrams } from './diagram-template';
import type { IInspectionDocument } from '../../models/inspection.model';
import { readReportContent } from './report-read';

export interface ReportPdfPhoto {
    id: string;
    dataUrl?: string;
}
export function escapeHtml(value: unknown): string {
    return String(value ?? '').replace(
        /[&<>"']/g,
        (character) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ??
            character,
    );
}
const label = (value: unknown) => escapeHtml(String(value ?? 'Not recorded').replace(/_/g, ' '));
const paragraph = (title: string, value?: string) =>
    value ? `<p><strong>${title}:</strong> ${escapeHtml(value)}</p>` : '';
export function renderReportHtml(
    inspection: IInspectionDocument,
    images: ReportPdfPhoto[],
): string {
    const report = inspection.report;
    if (!report) throw new Error('Inspection report is missing');
    const content = readReportContent(report);
    const vehicle = inspection.vehicle as unknown as {
        make?: string;
        vehicleModel?: string;
        year?: number;
        registrationNumber?: string;
        chassisNumber?: string;
    };
    const inspector = inspection.inspector as unknown as {
        name?: string;
        firstName?: string;
        lastName?: string;
    };
    const findings = content.sections.flatMap((section) =>
        section.findings.map((finding) => ({ section: section.title, ...finding })),
    );
    const priorities = { urgent: 0, repair_soon: 1, monitor: 2 };
    const actions = findings
        .filter((finding) => finding.severity || finding.recommendedAction)
        .sort(
            (a, b) =>
                (a.severity ? priorities[a.severity] : 3) -
                (b.severity ? priorities[b.severity] : 3),
        );
    const limitations = findings.filter((finding) => finding.outcome !== 'assessed');
    const markers = findings.filter((item) => item.damageLocation);
    const linked = new Set(findings.flatMap((finding) => finding.photoIds));
    const diagrams = reportDiagrams(content);
    for (const { rows } of diagrams) {
        for (const { mark } of rows) mark.photoIds.forEach((id) => linked.add(id));
    }
    const photo = (id: string): string => {
        const metadata = content.photos.find((item) => item.id === id);
        const dataUrl = images.find((item) => item.id === id)?.dataUrl;
        return `<figure>${dataUrl && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(dataUrl) ? `<img src="${dataUrl}" alt="${escapeHtml(metadata?.caption || 'Inspection evidence')}" />` : '<div class="missing">Photo unavailable at generation time</div>'}<figcaption>Photo ${content.photos.findIndex((item) => item.id === id) + 1} · ${escapeHtml((metadata?.caption || 'No caption') + (metadata?.originalPublicId ? ' (annotated; original retained online)' : ''))}${metadata?.location ? ` · ${escapeHtml(metadata.location)}` : ''}</figcaption></figure>`;
    };
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Inspection ${escapeHtml(inspection.bookingReference)}</title><style>
        @page { size: A4; margin: 16mm 12mm 20mm; } * { box-sizing: border-box; }
        body { font: 11px/1.55 Arial, sans-serif; color: #17212f; margin: 0; }
        h1 { font-size: 26px; margin: 0 0 6px; } h2 { font-size: 18px; border-bottom: 2px solid #243b64; padding-bottom: 5px; margin-top: 24px; break-after: avoid; }
        h3 { font-size: 14px; margin: 0 0 8px; break-after: avoid; } p { white-space: pre-wrap; overflow-wrap: anywhere; }
        header { border-bottom: 3px solid #243b64; padding-bottom: 15px; } .muted { color: #536070; }
        .facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 14px 0; } .fact { background: #f2f4f7; padding: 10px; }
        .badge { border: 1px solid #738095; padding: 3px 7px; display: inline-block; border-radius: 4px; margin-right: 5px; }
        .urgent { border: 2px solid #a51e2c; font-weight: bold; } article { border: 1px solid #ccd2da; padding: 12px; margin: 12px 0; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; margin: 12px 0; } th, td { border: 1px solid #ccd2da; padding: 7px; text-align: left; overflow-wrap: anywhere; } thead { display: table-header-group; } tr { break-inside: avoid; }
        .photos { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } figure { margin: 8px 0; break-inside: avoid; } img { width: 100%; height: 210px; object-fit: contain; background: #f5f6f8; } figcaption { margin-top: 5px; overflow-wrap: anywhere; } .missing { background: #f2f4f7; padding: 30px 10px; }
        footer { border-top: 1px solid #ccd2da; margin-top: 24px; padding-top: 12px; font-size: 10px; } nav a { color: #243b64; }
    </style></head><body>
    <header><h1>Vehicle inspection report</h1><p class="muted">${escapeHtml(inspection.bookingReference)} · Revision ${report.version} · ${escapeHtml(report.submittedAt ? new Date(report.submittedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10))}</p></header>
    <div class="facts"><div class="fact"><strong>Vehicle</strong><br>${escapeHtml(vehicle?.year)} ${escapeHtml(vehicle?.make)} ${escapeHtml(vehicle?.vehicleModel)}<br>Registration: ${escapeHtml(vehicle?.registrationNumber || 'Not recorded')}<br>VIN/chassis: ${escapeHtml(vehicle?.chassisNumber || 'Not recorded')}</div>
    <div class="fact"><strong>Inspection</strong><br>Inspector: ${escapeHtml(inspector?.name || [inspector?.firstName, inspector?.lastName].filter(Boolean).join(' ') || 'Not recorded')}<br>Odometer: ${escapeHtml(report.mileage || 'Not recorded')} miles<br>Fuel: ${label(report.fuelLevel)}</div></div>
    <h2>Summary</h2><p><strong>Inspector outcome: ${report.passedInspection === undefined ? 'Not recorded' : report.passedInspection ? 'Passed' : 'Failed'}</strong></p>
    <p>${findings.length} findings · ${findings.filter((item) => item.severity === 'urgent').length} urgent · ${limitations.length} limitations / unassessed items · ${content.photos.length} evidence photos</p>
    ${paragraph('Overall recommendations', report.recommendations)}${paragraph('General notes and limitations', report.additionalNotes)}
    ${limitations.length ? `<h2>Inspection limitations</h2><ul>${limitations.map((item) => `<li>${escapeHtml(item.section)} / ${escapeHtml(item.title)}: ${label(item.outcome)}${item.reason ? ` — ${escapeHtml(item.reason)}` : ''}</li>`).join('')}</ul>` : ''}
    ${actions.length ? `<h2>Recommended actions</h2><table><thead><tr><th>Priority</th><th>Finding</th><th>Action</th><th>Evidence</th></tr></thead><tbody>${actions.map((item) => `<tr><td>${label(item.severity || 'Action recorded')}</td><td>${escapeHtml(item.section)} / ${escapeHtml(item.title)}</td><td>${escapeHtml(item.recommendedAction || 'See observation')}</td><td>${item.photoIds.map((id) => `Photo ${content.photos.findIndex((photo) => photo.id === id) + 1}`).join(', ') || 'None linked'}</td></tr>`).join('')}</tbody></table>` : '<p>No item-specific actions recorded.</p>'}
    ${diagrams.map(scene=>renderDiagram(scene, photo, escapeHtml)).join('')}
    ${content.videos?.length ? `<h2>Video evidence</h2><p>Play these clips in the online report.</p><ol>${content.videos.map((clip,i)=>`<li>${escapeHtml(clip.caption || 'Video '+(i+1))}</li>`).join('')}</ol>` : ''}
    ${markers.length ? `<h2>Damage locations</h2><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 160" width="180" height="288" aria-label="Vehicle damage map"><text x="50" y="10" text-anchor="middle" font-size="7">FRONT</text><g fill="none" stroke="#17212f" stroke-width="1.5"><rect x="24" y="18" width="52" height="126" rx="15"/><path d="M29 48 Q50 35 71 48 L68 70 L32 70 Z M32 102 L68 102 L71 119 Q50 130 29 119 Z"/></g>${markers.map((item, index) => `<circle cx="${Number(item.damageLocation!.x)}" cy="${Number(item.damageLocation!.y) * 1.6}" r="5" fill="#17212f"/><text x="${Number(item.damageLocation!.x)}" y="${Number(item.damageLocation!.y) * 1.6 + 2}" text-anchor="middle" font-size="6" fill="white">${index + 1}</text>`).join('')}</svg><ol>${markers.map((item) => `<li>${escapeHtml(item.section)} / ${escapeHtml(item.title)}</li>`).join('')}</ol><p>Top view schematic; locations are approximate.</p>` : ''}
    <nav>Sections: ${content.sections.map((section, index) => `<a href="#section-${index}">${escapeHtml(section.title)}</a>`).join(' · ')}</nav>
    ${content.sections
        .map(
            (section, sectionIndex) =>
                `<section id="section-${sectionIndex}"><h2>${escapeHtml(section.title)}</h2>${section.findings
                    .map(
                        (
                            finding,
                        ) => `<article><h3>${escapeHtml(finding.title)}</h3><span class="badge">${label(finding.outcome)}</span>${finding.condition ? `<span class="badge">${label(finding.condition)}</span>` : ''}${finding.severity ? `<span class="badge ${finding.severity === 'urgent' ? 'urgent' : ''}">${label(finding.severity)}</span>` : ''}${paragraph('Location', finding.location)}${paragraph('Reason', finding.reason)}${paragraph('Observation', finding.observation)}${paragraph('Recommended action', finding.recommendedAction)}
    ${finding.measurements.length ? `<table><thead><tr><th>Measurement</th><th>Reading</th><th>Location</th></tr></thead><tbody>${finding.measurements.map((item) => `<tr><td>${escapeHtml(item.label)}</td><td>${escapeHtml(item.value)} ${escapeHtml(item.unit)}</td><td>${escapeHtml(item.location)}</td></tr>`).join('')}</tbody></table>` : ''}<div class="photos">${finding.photoIds.map(photo).join('')}</div></article>`,
                    )
                    .join('')}</section>`,
        )
        .join('')}
    ${
        content.photos.some((item) => !linked.has(item.id))
            ? `<h2>General photo evidence</h2><div class="photos">${content.photos
                  .filter((item) => !linked.has(item.id))
                  .map((item) => photo(item.id))
                  .join('')}</div>`
            : ''
    }
    <footer>This report records the inspector's observations at the time of inspection. Uninspected and inaccessible areas are listed as limitations. It does not guarantee future vehicle performance.</footer>
    </body></html>`;
}
