export interface DamageMarker {
    id: string;
    title: string;
    x: number;
    y: number;
}
export function ReportDamageMap({
    markers,
    onPlace,
    anchorPrefix = '',
}: {
    markers: DamageMarker[];
    anchorPrefix?: string;
    onPlace?: (point: { x: number; y: number }) => void;
}) {
    const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));
    return (
        <figure className="flex flex-col gap-2">
            <svg
                viewBox="0 0 100 160"
                className="h-80 w-full"
                role={onPlace ? 'button' : 'img'}
                tabIndex={onPlace ? 0 : undefined}
                aria-label={
                    onPlace
                        ? 'Vehicle damage location. Click to place; Enter places centrally; arrow keys adjust. Text location is also available.'
                        : 'Vehicle damage locations, front at top'
                }
                onClick={
                    onPlace
                        ? (event) => {
                              const bounds = event.currentTarget.getBoundingClientRect();
                              // Account for SVG's centered meet scaling instead of mapping the full element box.
                              const scale = Math.min(bounds.width / 100, bounds.height / 160);
                              const left = bounds.left + (bounds.width - 100 * scale) / 2;
                              const top = bounds.top + (bounds.height - 160 * scale) / 2;
                              onPlace({
                                  x: clamp((event.clientX - left) / scale),
                                  y: clamp((event.clientY - top) / scale / 1.6),
                              });
                          }
                        : undefined
                }
                onKeyDown={
                    onPlace
                        ? (event) => {
                              const marker = markers[0] ?? { x: 50, y: 50 };
                              const offsets: Record<string, [number, number]> = {
                                  ArrowLeft: [-2, 0],
                                  ArrowRight: [2, 0],
                                  ArrowUp: [0, -2],
                                  ArrowDown: [0, 2],
                                  Enter: [0, 0],
                                  ' ': [0, 0],
                              };
                              const offset = offsets[event.key];
                              if (offset) {
                                  event.preventDefault();
                                  onPlace({
                                      x: clamp(marker.x + offset[0]),
                                      y: clamp(marker.y + offset[1]),
                                  });
                              }
                          }
                        : undefined
                }
            >
                <title>Vehicle outline, front at top</title>
                <text x="50" y="10" textAnchor="middle" fontSize="7" fill="currentColor">
                    FRONT
                </text>
                <g fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="24" y="18" width="52" height="126" rx="15" />
                    <path d="M29 48 Q50 35 71 48 L68 70 L32 70 Z M32 102 L68 102 L71 119 Q50 130 29 119 Z M30 74 L30 98 M70 74 L70 98" />
                    <rect x="18" y="42" width="6" height="22" rx="2" />
                    <rect x="76" y="42" width="6" height="22" rx="2" />
                    <rect x="18" y="105" width="6" height="22" rx="2" />
                    <rect x="76" y="105" width="6" height="22" rx="2" />
                </g>
                {markers.map((marker, index) => (
                    <g key={marker.id}>
                        <circle cx={marker.x} cy={marker.y * 1.6} r="5" fill="currentColor" />
                        <text
                            x={marker.x}
                            y={marker.y * 1.6 + 2}
                            textAnchor="middle"
                            fontSize="6"
                            className="fill-background"
                        >
                            {index + 1}
                        </text>
                        <title>{marker.title}</title>
                    </g>
                ))}
            </svg>
            <figcaption>
                Top view schematic.{' '}
                {onPlace
                    ? 'Mark the approximate location, or describe it in the location field.'
                    : 'Markers refer to the findings below.'}
            </figcaption>
            {!onPlace && (
                <ol className="list-decimal pl-5">
                    {markers.map((marker) => (
                        <li key={marker.id}>
                            <a href={`#${anchorPrefix}finding-${marker.id}`} className="underline">
                                {marker.title}
                            </a>
                        </li>
                    ))}
                </ol>
            )}
        </figure>
    );
}
