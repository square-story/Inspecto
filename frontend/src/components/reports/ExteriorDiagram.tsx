import {
    exteriorDetails,
    exteriorDrawing,
    exteriorPalette,
    exteriorViewBox,
    viewLabels,
    type ExteriorMark,
    type ExteriorPart,
} from '@/features/inspection/exterior-template';

export function ExteriorDiagram({
    marks,
    onSelect,
    anchorPrefix,
}: {
    marks: ExteriorMark[];
    anchorPrefix?: string;
    onSelect?: (part: ExteriorPart) => void;
}) {
    const panels = exteriorDrawing(marks);
    return (
        <div className="min-w-0 space-y-3">
            <div className="rounded-xl border bg-slate-50 px-1 py-3">
                <svg
                    viewBox={exteriorViewBox}
                    role={onSelect || anchorPrefix ? 'group' : 'img'}
                    aria-label="Exterior condition, front facing up"
                    className="mx-auto block w-full max-w-[480px] select-none font-sans"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    stroke="#33475e"
                    strokeWidth="1.6"
                >
                    {viewLabels.map(({ x, text }) => (
                        <text
                            key={x}
                            x={x}
                            y="20"
                            textAnchor="middle"
                            stroke="none"
                            fill="#475569"
                            fontWeight="700"
                            fontSize="15"
                            letterSpacing="2"
                        >
                            {text}
                        </text>
                    ))}
                    {panels.map((panel) => {
                        const path = (
                            <path
                                key={panel.id}
                                d={panel.path}
                                transform={panel.transform || undefined}
                                fill={panel.fill}
                                data-panel={panel.id}
                                role={onSelect ? 'button' : undefined}
                                aria-label={`${panel.label}, ${panel.condition}`}
                                tabIndex={onSelect ? 0 : undefined}
                                className={
                                    onSelect
                                        ? 'cursor-pointer touch-manipulation hover:stroke-blue-700 hover:stroke-[3] focus-visible:stroke-blue-700 focus-visible:stroke-[4] focus-visible:outline-none'
                                        : undefined
                                }
                                onClick={onSelect && (() => onSelect(panel.id))}
                                onKeyDown={
                                    onSelect &&
                                    ((event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            onSelect(panel.id);
                                        }
                                    })
                                }
                            >
                                <title>
                                    {panel.label} · {panel.condition}
                                </title>
                            </path>
                        );
                        if (!anchorPrefix || !panel.number) return path;
                        return (
                            <a
                                key={panel.id}
                                href={`#${anchorPrefix}panel-${panel.id}`}
                                className="cursor-pointer hover:stroke-blue-700 hover:stroke-[3] focus-visible:stroke-blue-700 focus-visible:stroke-[4]"
                                aria-label={`Panel ${panel.number}, ${panel.label}, ${panel.condition}. View details`}
                            >
                                {path}
                            </a>
                        );
                    })}
                    <g pointerEvents="none" aria-hidden="true">
                        {exteriorDetails.map(({ transform, ...shape }, index) => (
                            <path key={index} {...shape} transform={transform || undefined} />
                        ))}
                        {panels
                            .filter((panel) => panel.number)
                            .map((panel) => (
                                <g key={panel.id} transform={`translate(${panel.x} ${panel.y})`}>
                                    <circle r="15" fill="#112337" stroke="white" strokeWidth="2" />
                                    <text
                                        y="5.5"
                                        textAnchor="middle"
                                        fontSize="16"
                                        fontWeight="700"
                                        fill="white"
                                        stroke="none"
                                    >
                                        {panel.number}
                                    </text>
                                </g>
                            ))}
                    </g>
                </svg>
            </div>
            <ul aria-label="Panel colours" className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
                {Object.values(exteriorPalette).map(({ label, fill }) => (
                    <li className="flex items-center gap-1.5" key={label}>
                        <span
                            className="size-3.5 rounded border border-black/20"
                            style={{ backgroundColor: fill }}
                        />
                        {label}
                    </li>
                ))}
            </ul>
        </div>
    );
}
