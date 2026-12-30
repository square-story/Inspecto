import type { DiagramScene } from './diagram-template';

export function renderDiagram(
    scene: DiagramScene,
    photo: (id: string) => string,
    escape: (text: string) => string,
) {
    const { template, parts: panels, rows, palette } = scene;
    const transform = (value: string) => (value ? ` transform="${value}"` : '');
    // Paths, labels and colours only come from the fixed template. Authored notes are escaped.
    return `<section><div style="break-inside:avoid"><h2>${escape(template.title)} · ${rows.length} of ${panels.length} ${template.noun}s recorded</h2>
    ${'description' in template ? `<p class="muted">${escape(template.description)}</p>` : ''}
    <svg xmlns="http://www.w3.org/2000/svg" style="display:block;margin:auto;width:105mm" viewBox="${template.viewBox}" aria-label="${escape(template.title)}, front facing up" stroke="#33475e" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
    ${template.labels.map(({ x, y, text }) => `<text x="${x}" y="${y}" text-anchor="middle" stroke="none" fill="#475569" font-weight="bold" font-size="15">${escape(text)}</text>`).join('')}
    ${panels.map((panel) => `<path d="${panel.path}" fill="${panel.fill}"${transform(panel.transform)}/>`).join('')}
    ${template.details.map((item) => `<path d="${item.d}" fill="${item.fill}" stroke="${item.stroke}"${transform(item.transform)}/>`).join('')}
    ${panels
        .filter((p) => p.number)
        .map(
            (p) =>
                `<circle cx="${p.x}" cy="${p.y}" r="15" fill="#112337" stroke="white" stroke-width="2"/><text x="${p.x}" y="${p.y + 5.5}" text-anchor="middle" font-size="16" font-weight="bold" fill="white" stroke="none">${p.number}</text>`,
        )
        .join('')}
    </svg><p style="text-align:center">${Object.values(palette)
        .map(
            ({ label, fill }) =>
                `<span style="white-space:nowrap;margin:0 5px"><span style="display:inline-block;width:10px;height:10px;background:${fill};border:1px solid #64748b"></span> ${label}</span>`,
        )
        .join('')}</p></div>
    ${rows
        .map(
            ({ part, mark, readings }) =>
                `<article><h3>${part.number}. ${escape(part.label)} · ${escape(part.condition)}</h3>${readings ? `<p>${escape(readings)}</p>` : ''}${mark.issues.length ? `<p>${mark.issues.map(escape).join(' · ')}</p>` : ''}${mark.note ? `<p>${escape(mark.note)}</p>` : ''}<div class="photos">${mark.photoIds.map(photo).join('')}</div></article>`,
        )
        .join('')}</section>`;
}
