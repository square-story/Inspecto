// Default for new bookings without a custom package. Sync with backend/scripts/sync-diagrams.sh.
const groups = [
    [
        'exterior',
        'Exterior',
        [
            'Body panels and paint',
            'Doors, bonnet and boot',
            'Glass and windscreen',
            'Mirrors',
            'Wipers and washers',
        ],
    ],
    [
        'lights',
        'Lights and electrical',
        [
            'Headlights',
            'Indicators and hazards',
            'Brake and tail lights',
            'Horn',
            'Battery and terminals',
        ],
    ],
    [
        'tires',
        'Tyres and wheels',
        [
            'Front-left tyre and rim',
            'Front-right tyre and rim',
            'Rear-left tyre and rim',
            'Rear-right tyre and rim',
            'Spare tyre and tools',
        ],
    ],
    [
        'engine',
        'Engine',
        [
            'Engine oil level and leaks',
            'Coolant level',
            'Air filter',
            'Belts and hoses',
            'Engine noise and vibration',
        ],
    ],
    [
        'transmission',
        'Gearbox and transmission',
        [
            'Gear shifting',
            'Gearbox oil leaks',
            'Clutch or torque converter',
            'Drive shafts and CV joints',
            'Transmission noise',
        ],
    ],
    [
        'brakes',
        'Brakes and steering',
        [
            'Brake pedal feel',
            'Brake pads and discs',
            'Handbrake',
            'Steering play and noise',
            'Power steering leaks',
        ],
    ],
    [
        'suspension',
        'Suspension and underbody',
        [
            'Shock absorbers',
            'Suspension arms and bushes',
            'Underbody and chassis',
            'Exhaust system',
            'CV boots and joints',
        ],
    ],
    [
        'interior',
        'Interior and cabin',
        [
            'Dashboard and airbag warning lights',
            'Seats and seatbelts',
            'AC cooling and controls',
            'Power windows and locks',
            'Trim, carpet and roof lining',
        ],
    ],
    [
        'road',
        'Road test',
        [
            'Acceleration',
            'Braking in motion',
            'Steering on road',
            'Gear changes on road',
            'Unusual noises',
        ],
    ],
] as const;

export function standardChecklist() {
    return {
        version: 2,
        sections: groups.map(([key, title, checks]) => ({
            id: `section-${key}`,
            title,
            items: checks.map((name, index) => ({
                id: `check-${key}-${index + 1}`,
                title: name,
                required: true,
            })),
        })),
        suggestedPhotos: [
            'Front',
            'Rear',
            'Left side',
            'Right side',
            'Dashboard',
            'Odometer',
            'Engine bay',
            'Each tire',
            'Cabin',
        ],
    };
}
