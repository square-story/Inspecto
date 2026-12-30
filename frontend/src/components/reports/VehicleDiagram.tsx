import type { DiagramScene, DiagramMark } from '@/features/inspection/diagram-template';

export function VehicleDiagram({
    scene,
    onSelect,
    anchorPrefix,
}: {
    scene: DiagramScene;
    anchorPrefix?: string;
    onSelect?: (part: DiagramMark['part']) => void;
}) {
    const { template, parts: panels, palette } = scene;
    return (
        <div className="min-w-0 space-y-3">
            <div className="rounded-xl border bg-slate-50 px-1 py-3">
                <svg
                    viewBox={template.viewBox}
                    role={onSelect || anchorPrefix ? 'group' : 'img'}
                    aria-label={`${template.title}, front facing up`}
                    className="mx-auto block w-full max-w-[480px] select-none font-sans"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    stroke="#33475e"
                    strokeWidth="1.6"
                >
                    {template.labels.map(({ x, y, text }) => (
                        <text
                            key={text}
                            x={x}
                            y={y}
                            textAnchor="middle"
                            stroke="none"
                            fill="#475569"
                            fontWeight="700"
                            fontSize="15"
                            letterSpacing={template.kind === 'exterior' ? 2 : 0}
                        >
                            {text}
                        </text>
                    ))}
                    {panels.map((panel) => {
                        const hitPath = 'hitPath' in panel ? panel.hitPath : undefined;
                        const path = (
                            <g key={panel.id}>
                                {hitPath && (
                                    <path
                                        d={panel.path}
                                        fill={panel.fill}
                                        aria-hidden="true"
                                        pointerEvents="none"
                                    />
                                )}
                                <path
                                    d={hitPath ?? panel.path}
                                    transform={panel.transform || undefined}
                                    fill={hitPath ? 'transparent' : panel.fill}
                                    stroke={hitPath ? 'transparent' : undefined}
                                    data-part={panel.id}
                                    data-component={
                                        template.kind === 'engine' ? panel.id : undefined
                                    }
                                    data-panel={template.kind === 'exterior' ? panel.id : undefined}
                                    data-tyre={template.kind === 'tyres' ? panel.id : undefined}
                                    role={onSelect ? 'button' : undefined}
                                    aria-label={`${panel.label}, ${panel.condition}`}
                                    tabIndex={onSelect ? 0 : undefined}
                                    className={
                                        onSelect
                                            ? 'cursor-pointer touch-manipulation hover:stroke-blue-700 hover:stroke-[3] focus-visible:stroke-blue-700 focus-visible:stroke-[4] focus-visible:outline-none'
                                            : anchorPrefix && panel.number && hitPath
                                              ? 'hover:stroke-blue-700 group-focus-visible:stroke-blue-700'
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
                            </g>
                        );
                        if (!anchorPrefix || !panel.number) return path;
                        return (
                            <a
                                key={panel.id}
                                href={`#${anchorPrefix}${template.noun}-${panel.id}`}
                                className="group cursor-pointer hover:stroke-blue-700 hover:stroke-[3] focus-visible:stroke-blue-700 focus-visible:stroke-[4]"
                                aria-label={`${template.noun} ${panel.number}, ${panel.label}, ${panel.condition}. View details`}
                            >
                                {path}
                            </a>
                        );
                    })}
                    <g pointerEvents="none" aria-hidden="true">
                        {template.details.map(({ transform, ...shape }, index) => (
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
            <ul
                aria-label={`${template.title} colours`}
                className="flex flex-wrap gap-x-4 gap-y-2 text-xs"
            >
                {Object.values(palette).map(({ label, fill }) => (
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
