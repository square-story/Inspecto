import {
    exteriorDetails,
    exteriorDrawing,
    exteriorPalette,
    exteriorViewBox,
    viewLabels,
    exteriorRows,
} from './exterior-template';
import type { ReportContent } from './report-content';

export function renderExterior(
    content: ReportContent,
    photo: (id: string) => string,
    escape: (text: string) => string,
) {
    const marks = content.exterior?.marks;
    if (!marks?.length) return '';
    const panels = exteriorDrawing(marks);
    const transform = (value: string) => (value ? ` transform="${value}"` : '');
    // Paths, labels and colours only come from the fixed template. Authored notes are escaped.
    return `<section><div style="break-inside:avoid"><h2>Exterior condition · ${marks.length} of ${panels.length} panels recorded</h2>
    <svg xmlns="http://www.w3.org/2000/svg" style="display:block;margin:auto;width:105mm" viewBox="${exteriorViewBox}" aria-label="Exterior condition, front facing up" stroke="#33475e" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
    ${viewLabels.map(({ x, text }) => `<text x="${x}" y="20" text-anchor="middle" stroke="none" fill="#475569" font-weight="bold" font-size="15">${text}</text>`).join('')}
    ${panels.map((panel) => `<path d="${panel.path}" fill="${panel.fill}"${transform(panel.transform)}/>`).join('')}
    ${exteriorDetails.map((item) => `<path d="${item.d}" fill="${item.fill}" stroke="${item.stroke}"${transform(item.transform)}/>`).join('')}
    ${panels
        .filter((p) => p.number)
        .map(
            (p) =>
                `<circle cx="${p.x}" cy="${p.y}" r="15" fill="#112337" stroke="white" stroke-width="2"/><text x="${p.x}" y="${p.y + 5.5}" text-anchor="middle" font-size="16" font-weight="bold" fill="white" stroke="none">${p.number}</text>`,
        )
        .join('')}
    </svg><p style="text-align:center">${Object.values(exteriorPalette)
        .map(
            ({ label, fill }) =>
                `<span style="white-space:nowrap;margin:0 5px"><span style="display:inline-block;width:10px;height:10px;background:${fill};border:1px solid #64748b"></span> ${label}</span>`,
        )
        .join('')}</p></div>
    ${exteriorRows(marks)
        .map(
            ({ part, mark, style }, i) =>
                `<article><h3>${i + 1}. ${part.label} · ${style.label}</h3>${mark.issues.length ? `<p>${mark.issues.map(escape).join(' · ')}</p>` : ''}${mark.note ? `<p>${escape(mark.note)}</p>` : ''}<div class="photos">${mark.photoIds.map(photo).join('')}</div></article>`,
        )
        .join('')}</section>`;
}
