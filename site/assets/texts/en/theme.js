/* English texts of the colour form, keyed by the token of the colour; see
   docs/schema.md. */

/** @type {import('../t.js').Texts} */
export const theme = {
	// what the two fields of a colour share
	'theme.mode.light.label': 'Light',
	'theme.mode.dark.label': 'Dark',

	'problem.theme-colour': '{label}, {mode}: this is not a colour.',
	'problem.theme-contrast': '{label} on {ground}, {mode}: {ratio}, needs {min}:1.',

	// grounds that are no colour of their own (themetokens.js)
	'theme.ground.running': 'Running card',
	'theme.ground.included': 'Included chip',
	'theme.ground.search': 'Search field',

	'theme.section.brand.title': 'Brand and controls',
	'theme.--color-primary-500.label': 'Brand colour',
	'theme.--color-primary-500.hint':
		'Header, and in light mode also buttons, links and times, unless they have a colour of their own below.',
	'theme.--color-primary.label': 'Header background',
	'theme.--color-on-primary.label': 'Text on the header',
	'theme.--accent-primary.label': 'Buttons and selection',
	'theme.--accent-primary.hint': 'Fill of main buttons, selected chips and map pins.',
	'theme.--accent-primary-text.label': 'Text on buttons and selection',
	'theme.--color-primary-text.label': 'Links, times and headings',
	'theme.--color-primary-text.hint': 'Follows the buttons unless set.',
	'theme.--color-accent-500.label': 'Accent',
	'theme.--color-accent-500.hint':
		'Fills: number of filters and notices. Choose one that differs from the state colours.',
	'theme.--color-on-accent.label': 'Text on the accent',
	'theme.--color-accent-text.label': 'Accent as text',
	'theme.--color-accent-text.hint': 'Category labels, saved star, active filter button. Follows the accent unless set.',

	'theme.section.page.title': 'Page and text',
	'theme.--color-bg.label': 'Page background',
	'theme.--color-surface.label': 'Card background',
	'theme.--color-surface.hint': 'Event cards, toolbar, fields and chips.',
	'theme.--color-text.label': 'Text',
	'theme.--color-text-muted.label': 'Secondary text',
	'theme.--color-text-muted.hint': 'Place, price, footer.',
	'theme.--color-border.label': 'Borders',
	'theme.--color-border.hint': 'Decorative: no minimum contrast.',
	'theme.--focus-ring.label': 'Keyboard focus',
	'theme.--focus-ring.hint': 'Outline of the element that has the focus.',
	'theme.--color-disabled.label': 'Disabled controls',
	'theme.--color-disabled.hint': 'Text, icon and border of a control that cannot be used at the moment.',

	'theme.section.states.title': 'States',
	'theme.--color-success-500.label': 'Running',
	'theme.--color-success-500.hint': 'Badge and left edge; running cards are tinted with it.',
	'theme.--color-success-text-on-500.label': 'Text on “running”',
	'theme.--color-danger-500.label': 'Cancelled and sold out',
	'theme.--color-danger-text-on-500.label': 'Text on “cancelled” and “sold out”',
	'theme.--color-danger-surface.label': 'Notice of a cancelled event',
	'theme.--color-danger-surface.hint': 'Background of the notice on the event’s page.',
	'theme.--color-on-danger-surface.label': 'Text of that notice',
	'theme.--color-surface-ended.label': 'Card of an ended event',
	'theme.--color-surface-ended.hint': 'Follows the page background unless set.',
	'theme.--color-text-ended.label': 'Text of an ended event',
	'theme.--color-text-ended.hint': 'Follows the secondary text unless set.',

	'theme.section.other.title': 'Search, map and shadows',
	'theme.--color-search-bg.label': 'Search field',
	'theme.--color-search-text.label': 'Text in the search field',
	'theme.--color-search-hover.label': 'Clear button of the search, pointed at',
	'theme.--color-hover.label': 'Header buttons, pointed at',
	'theme.--color-map-pin-outline.label': 'Outline of map pins',
	'theme.--color-backdrop.label': 'Shade behind dialogs',
	'theme.--color-shadow.label': 'Shadow',
	'theme.--color-shadow-strong.label': 'Strong shadow',
};
