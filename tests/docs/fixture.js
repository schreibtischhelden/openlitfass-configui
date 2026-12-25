/* A small schema and docs page for the tests of the docs check. */

export const node = {
	o: { name: 's', delaySeconds: 'i', sitemap: 'b', items: { l: { o: { title: 's' } } }, output: 's' },
};

export const additions = {
	migrated: true,
	fields: {
		name: { control: 'text', required: true },
		delaySeconds: { control: 'number', default: 60, env: 'OL_DELAY' },
		sitemap: { control: 'checkbox', default: false },
		items: { control: 'list', item: { fields: { title: { control: 'text', required: true } } } },
	},
};

export const page = `# Page

## Keys

\`\`\`sh
| Field | not a table |
|---|---|
\`\`\`

| Field | Default | Meaning |
|---|---|---|
| \`name\` | required | a \\| b |
| \`delaySeconds\` | \`1m\` | |
| \`sitemap\` | \`false\` | |
| \`items[].title\` | required | |

## Variables

| Variable | Default |
|---|---|
| \`OL_DELAY\` | \`instance.json\` \`delaySeconds\` |
`;

/** @type {import('./check.js').Spec[]} */
export const specs = [
	{ kind: 'fixture', page: 'page', heading: 'Keys', complete: true, defaults: 'Default' },
	{
		kind: 'fixture',
		page: 'page',
		heading: 'Variables',
		column: 'Default',
		pattern: /`instance\.json` `([A-Za-z]+)`/,
		variables: 'Variable',
	},
];

export const exceptions = { fixture: { output: 'written by the core' } };
