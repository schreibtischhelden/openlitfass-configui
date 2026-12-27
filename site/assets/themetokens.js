/* openLitfass config: the colour tokens of the core with their default
   values, the roles the form offers and the pairs whose contrast counts.
   Data only.

   A new colour token in the core's web/css/tokens.css needs an entry in
   DEFAULTS and one in ROLES (or in NOT_OFFERED, with the reason), and its
   text and background pairs in PAIRS. tests/theme/ fails until it has them. */
import { t } from './texts/t.js';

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
		'--color-map-edge': 'var(--color-danger-500)',
		'--color-map-border': '#5b21b6',
		'--color-map-border-halo': '#ffffff',
		'--color-map-edge-on-dark': '#ff9d8f',
		'--color-map-border-on-dark': '#c4b5fd',
		'--color-map-border-halo-on-dark': '#1c1c1b',
		'--color-map-point-outline-on-dark': '#ffffff',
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
		'--color-map-border-halo': '#d4d4d4',
		'--color-danger-surface': '#3a1d1a',
		'--color-on-danger-surface': '#f5dfdd',
	},
};

/* the colours the form offers, in its order; `id` is the section of the form.
   Their labels and hints are in texts/en/theme.js. */
const ROLES = [
	{
		id: 'brand',
		items: [
			{ token: '--color-primary-500' },
			{ token: '--color-primary' },
			{ token: '--color-on-primary' },
			{ token: '--accent-primary' },
			{ token: '--accent-primary-text' },
			{ token: '--color-primary-text' },
			{ token: '--color-accent-500' },
			{ token: '--color-on-accent' },
			{ token: '--color-accent-text' },
		],
	},
	{
		id: 'page',
		items: [
			{ token: '--color-bg' },
			{ token: '--color-surface' },
			{ token: '--color-text' },
			{ token: '--color-text-muted' },
			{ token: '--color-border' },
			{ token: '--focus-ring' },
			{ token: '--color-disabled' },
		],
	},
	{
		id: 'states',
		items: [
			{ token: '--color-success-500' },
			{ token: '--color-success-text-on-500' },
			{ token: '--color-danger-500' },
			{ token: '--color-danger-text-on-500' },
			{ token: '--color-danger-surface' },
			{ token: '--color-on-danger-surface' },
			{ token: '--color-surface-ended' },
			{ token: '--color-text-ended' },
		],
	},
	{
		id: 'other',
		items: [
			{ token: '--color-search-bg' },
			{ token: '--color-search-text' },
			{ token: '--color-search-hover' },
			{ token: '--color-hover' },
			{ token: '--color-map-pin-outline' },
			{ token: '--color-map-edge' },
			{ token: '--color-map-border' },
			{ token: '--color-map-border-halo' },
			{ token: '--color-map-edge-on-dark' },
			{ token: '--color-map-border-on-dark' },
			{ token: '--color-map-border-halo-on-dark' },
			{ token: '--color-map-point-outline-on-dark' },
			{ token: '--color-backdrop' },
			{ token: '--color-shadow' },
			{ token: '--color-shadow-strong' },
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
	running: { mix: ['--color-success-500', 12, '--color-surface'] },
	included: { mix: ['--accent-primary', 35, '--color-surface'] },
	search: { over: ['--color-search-bg', '--color-primary'] },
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
	{ fg: '--color-map-border', on: ['--color-map-border-halo'], min: COMPONENT },
	{ fg: '--color-map-border-on-dark', on: ['--color-map-border-halo-on-dark'], min: COMPONENT },
	// WCAG asks nothing of a disabled control; it should stay visible all the same
	{ fg: '--color-disabled', on: ['--color-bg', '--color-surface'], min: COMPONENT },
];

const STATES = ['--color-danger-500', '--color-success-500'];

const isOffered = (token) => ROLES.some(({ items }) => items.some((role) => role.token === token));

/* the name of a colour role or ground for the user, that of a token without a role as it is */
function labelOf(name) {
	if (GROUNDS[name]) return t(`theme.ground.${name}`);
	return isOffered(name) ? t(`theme.${name}.label`) : name;
}

export { DEFAULTS, GROUNDS, labelOf, MODES, NOT_OFFERED, PAIRS, ROLES, STATES };
