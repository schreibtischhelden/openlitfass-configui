/* openLitfass config: the colour tokens of the core with their default
   values, the roles the form offers and the pairs whose contrast counts.
   Data only.

   A new colour token in the core's web/css/tokens.css needs an entry in
   DEFAULTS and one in ROLES (or in NOT_OFFERED, with the reason), and its
   text and background pairs in PAIRS. tests/theme/ fails until it has them. */

const MODES = ['light', 'dark'];

/* tokens.css: light holds every colour token, dark only those with a
   value of their own in dark mode */
const DEFAULTS = {
	light: {
		'--color-primary-50': '#E6E9EC',
		'--color-primary-200': '#A3ACB6',
		'--color-primary-500': '#2F3E4E',
		'--color-primary-700': '#222E3A',
		'--color-primary-900': '#151D25',
		'--color-neutral-0': '#FFFFFF',
		'--color-neutral-50': '#F4F4F2',
		'--color-neutral-200': '#4A4A48',
		'--color-neutral-400': '#868684',
		'--color-neutral-600': '#BDBDBB',
		'--color-neutral-900': '#1C1C1B',
		'--color-accent-500': '#B4532A',
		'--color-success-100': '#E2EBE4',
		'--color-success-500': '#4B8058',
		'--color-success-text-on-500': '#FFFFFF',
		'--color-warning-100': '#F6ECDE',
		'--color-warning-500': '#C98A2E',
		'--color-warning-text-on-500': '#1C1C1B',
		'--color-danger-100': '#F5DFDD',
		'--color-danger-500': '#C1392B',
		'--color-danger-text-on-500': '#FFFFFF',
		'--color-info-100': '#E0EAEE',
		'--color-info-500': '#3B7A94',
		'--color-info-text-on-500': '#FFFFFF',
		'--bg-page': 'var(--color-neutral-50)',
		'--bg-surface': 'var(--color-neutral-0)',
		'--text-primary': 'var(--color-neutral-900)',
		'--text-secondary': '#707070',
		'--border-color': '#DFDFDF',
		'--accent-primary': 'var(--color-primary-500)',
		'--accent-primary-text': '#FFFFFF',
		'--focus-ring': 'var(--color-info-500)',
		'--focus-ring-text': '#FFFFFF',
		'--color-bg': '#f6f5f1',
		'--color-surface': '#ffffff',
		'--color-text': '#232323',
		'--color-text-muted': '#6b6b6b',
		'--color-border': '#e4e2db',
		'--color-surface-ended': 'color-mix(in srgb, var(--color-bg) 97%, #000000)',
		'--color-text-ended': 'var(--color-text-muted)',
		'--color-disabled': 'color-mix(in srgb, var(--color-text-muted) 80%, var(--color-surface))',
		'--color-primary': 'var(--color-primary-500)',
		'--color-primary-mid': 'var(--color-primary-700)',
		'--color-primary-light': 'var(--color-primary-50)',
		'--color-accent': 'var(--color-accent-500)',
		'--color-accent-text': 'color-mix(in srgb, var(--color-accent-500) 90%, #000000)',
		'--color-primary-text': 'var(--accent-primary)',
		'--color-on-primary': '#ffffff',
		'--color-on-accent': '#ffffff',
		'--color-danger-surface': 'var(--color-danger-100)',
		'--color-on-danger-surface': '#5a1a13',
		'--color-hover': 'rgb(127 127 127 / 0.15)',
		'--color-search-bg': 'rgb(255 255 255 / 0.94)',
		'--color-search-text': '#1c1c1b',
		'--color-search-hover': 'rgb(0 0 0 / 0.08)',
		'--color-backdrop': 'rgb(0 0 0 / 0.4)',
		'--color-shadow': 'rgb(0 0 0 / 0.18)',
		'--color-shadow-strong': 'rgb(0 0 0 / 0.4)',
		'--color-map-pin-outline': '#ffffff',
	},
	dark: {
		'--bg-page': 'var(--color-primary-900)',
		'--bg-surface': 'var(--color-primary-700)',
		'--text-primary': 'var(--color-neutral-50)',
		'--text-secondary': 'var(--color-primary-200)',
		'--border-color': '#34414E',
		'--accent-primary': 'var(--color-primary-200)',
		'--accent-primary-text': 'var(--color-primary-900)',
		'--focus-ring': '#93B6C4',
		'--focus-ring-text': 'var(--color-primary-900)',
		'--color-bg': 'var(--bg-page)',
		'--color-surface': 'var(--bg-surface)',
		'--color-primary-light': 'var(--color-primary-200)',
		'--color-text': 'var(--text-primary)',
		'--color-text-muted': 'var(--text-secondary)',
		'--color-border': 'var(--border-color)',
		'--color-surface-ended': 'color-mix(in srgb, var(--color-bg) 75%, #000000)',
		'--color-disabled': 'color-mix(in srgb, var(--color-text-muted) 65%, var(--color-surface))',
		'--color-accent-text': 'color-mix(in srgb, var(--color-accent-500) 60%, #ffffff)',
		'--color-map-pin-outline': 'var(--color-primary-900)',
		'--color-danger-surface': '#3a1d1a',
		'--color-on-danger-surface': '#f5dfdd',
	},
};

/* the colours the form offers, in its order */
const ROLES = [
	{
		group: 'Brand and controls',
		items: [
			{
				token: '--color-primary-500',
				label: 'Brand colour',
				hint: 'Header, and in light mode also buttons, links and times, unless they have a colour of their own below.',
			},
			{ token: '--color-primary', label: 'Header background' },
			{ token: '--color-on-primary', label: 'Text on the header' },
			{
				token: '--accent-primary',
				label: 'Buttons and selection',
				hint: 'Fill of main buttons, selected chips and map pins.',
			},
			{ token: '--accent-primary-text', label: 'Text on buttons and selection' },
			{ token: '--color-primary-text', label: 'Links, times and headings', hint: 'Follows the buttons unless set.' },
			{
				token: '--color-accent-500',
				label: 'Accent',
				hint: 'Fills: number of filters and notices. Choose one that differs from the state colours.',
			},
			{ token: '--color-on-accent', label: 'Text on the accent' },
			{
				token: '--color-accent-text',
				label: 'Accent as text',
				hint: 'Category labels, saved star, active filter button. Follows the accent unless set.',
			},
		],
	},
	{
		group: 'Page and text',
		items: [
			{ token: '--color-bg', label: 'Page background' },
			{ token: '--color-surface', label: 'Card background', hint: 'Event cards, toolbar, fields and chips.' },
			{ token: '--color-text', label: 'Text' },
			{ token: '--color-text-muted', label: 'Secondary text', hint: 'Place, price, footer.' },
			{ token: '--color-border', label: 'Borders', hint: 'Decorative: no minimum contrast.' },
			{ token: '--focus-ring', label: 'Keyboard focus', hint: 'Outline of the element that has the focus.' },
			{
				token: '--color-disabled',
				label: 'Disabled controls',
				hint: 'Text, icon and border of a control that cannot be used at the moment.',
			},
		],
	},
	{
		group: 'States',
		items: [
			{
				token: '--color-success-500',
				label: 'Running',
				hint: 'Badge and left edge; running cards are tinted with it.',
			},
			{ token: '--color-success-text-on-500', label: 'Text on “running”' },
			{ token: '--color-danger-500', label: 'Cancelled and sold out' },
			{ token: '--color-danger-text-on-500', label: 'Text on “cancelled” and “sold out”' },
			{
				token: '--color-danger-surface',
				label: 'Notice of a cancelled event',
				hint: 'Background of the notice on the event’s page.',
			},
			{ token: '--color-on-danger-surface', label: 'Text of that notice' },
			{
				token: '--color-surface-ended',
				label: 'Card of an ended event',
				hint: 'Follows the page background unless set.',
			},
			{ token: '--color-text-ended', label: 'Text of an ended event', hint: 'Follows the secondary text unless set.' },
		],
	},
	{
		group: 'Search, map and shadows',
		items: [
			{ token: '--color-search-bg', label: 'Search field' },
			{ token: '--color-search-text', label: 'Text in the search field' },
			{ token: '--color-search-hover', label: 'Clear button of the search, pointed at' },
			{ token: '--color-hover', label: 'Header buttons, pointed at' },
			{ token: '--color-map-pin-outline', label: 'Outline of map pins' },
			{ token: '--color-backdrop', label: 'Shade behind dialogs' },
			{ token: '--color-shadow', label: 'Shadow' },
			{ token: '--color-shadow-strong', label: 'Strong shadow' },
		],
	},
];

/* colour tokens without an input: "via" names the role that sets the
   token, the others are used by no stylesheet directly */
const PALETTE = 'palette step: only the default of other roles';
const UNUSED = 'not used by the core’s stylesheets';
const LATER = 'kept for “few places”, which the core does not show yet';
const NOT_OFFERED = {
	'--color-accent': {
		via: '--color-accent-500',
		why: 'the embed’s accent parameter sets --color-accent-500, so the form does too',
	},
	'--color-primary-50': { why: PALETTE },
	'--color-primary-200': { why: PALETTE },
	'--color-primary-700': { why: PALETTE },
	'--color-primary-900': { why: PALETTE },
	'--color-neutral-0': { why: PALETTE },
	'--color-neutral-50': { why: PALETTE },
	'--color-neutral-200': { why: PALETTE },
	'--color-neutral-400': { why: PALETTE },
	'--color-neutral-600': { why: PALETTE },
	'--color-neutral-900': { why: PALETTE },
	'--color-danger-100': { why: PALETTE },
	'--color-info-500': { why: PALETTE },
	'--color-success-100': { why: UNUSED },
	'--color-warning-100': { why: UNUSED },
	'--color-warning-500': { why: LATER },
	'--color-warning-text-on-500': { why: LATER },
	'--color-info-100': { why: UNUSED },
	'--color-info-text-on-500': { why: UNUSED },
	'--focus-ring-text': { why: UNUSED },
	'--color-primary-mid': { why: UNUSED },
	'--color-primary-light': { why: UNUSED },
	'--bg-page': { why: 'default of --color-bg in dark mode' },
	'--bg-surface': { why: 'default of --color-surface in dark mode' },
	'--text-primary': { why: 'default of --color-text in dark mode' },
	'--text-secondary': { why: 'default of --color-text-muted in dark mode' },
	'--border-color': { why: 'default of --color-border in dark mode' },
};

/* Grounds that are not a single token: mixed as the core's stylesheets do
   (color-mix in srgb), or translucent over another token. */
const GROUNDS = {
	running: { label: 'Running card', mix: ['--color-success-500', 12, '--color-surface'] },
	included: { label: 'Included chip', mix: ['--accent-primary', 35, '--color-surface'] },
	search: { label: 'Search field', over: ['--color-search-bg', '--color-primary'] },
};

const TEXT = 4.5;
const COMPONENT = 3;

/* every foreground on the grounds it appears on in the core */
const PAIRS = [
	{ fg: '--color-on-primary', on: ['--color-primary'], min: TEXT },
	{ fg: '--accent-primary-text', on: ['--accent-primary'], min: TEXT },
	{ fg: '--color-primary-text', on: ['--color-bg', '--color-surface', 'running'], min: TEXT },
	{ fg: '--color-accent-text', on: ['--color-bg', '--color-surface', 'running', '--color-surface-ended'], min: TEXT },
	{ fg: '--color-on-accent', on: ['--color-accent-500'], min: TEXT },
	{ fg: '--color-text', on: ['--color-bg', '--color-surface', 'running', 'included'], min: TEXT },
	{ fg: '--color-text-muted', on: ['--color-bg', '--color-surface', 'running'], min: TEXT },
	{ fg: '--color-text-ended', on: ['--color-surface-ended'], min: TEXT },
	{ fg: '--color-success-text-on-500', on: ['--color-success-500'], min: TEXT },
	{ fg: '--color-danger-text-on-500', on: ['--color-danger-500'], min: TEXT },
	{ fg: '--color-on-danger-surface', on: ['--color-danger-surface'], min: TEXT },
	{ fg: '--color-search-text', on: ['search'], min: TEXT },
	{ fg: '--accent-primary', on: ['--color-bg', '--color-surface'], min: COMPONENT },
	{ fg: '--focus-ring', on: ['--color-bg', '--color-surface'], min: COMPONENT },
	{ fg: '--color-map-pin-outline', on: ['--accent-primary', '--color-accent-500'], min: COMPONENT },
	// WCAG asks nothing of a disabled control; it should stay visible all the same
	{ fg: '--color-disabled', on: ['--color-bg', '--color-surface'], min: COMPONENT },
];

const STATES = ['--color-danger-500', '--color-success-500'];

const LABELS = {};
ROLES.forEach((group) =>
	group.items.forEach((role) => {
		LABELS[role.token] = role.label;
	}),
);
const labelOf = (name) => (GROUNDS[name] ? GROUNDS[name].label : LABELS[name] || name);

export { DEFAULTS, GROUNDS, labelOf, MODES, NOT_OFFERED, PAIRS, ROLES, STATES };
