/* The fields of the Legal page (docs/schema.md, "Kinds without a file of the
   core"): what the templates of legal/templates.js take. */

const text = (section, more) => ({ section, control: /** @type {const} */ ('text'), ...more });
const textarea = (section, more) => ({ section, control: /** @type {const} */ ('textarea'), ...more });

/** @type {import('../resolve.js').Additions} */
const additions = {
	sections: [{ id: 'operator', open: true }, { id: 'content' }, { id: 'hosting', open: true }],
	fields: {
		name: text('operator', { required: true }),
		address: textarea('operator', { required: true }),
		'e-mail': text('operator', { required: true, format: 'email', pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]+' }),
		phone: text('operator', { format: 'tel' }),

		responsible_person: text('content'),
		responsible_address: textarea('content'),

		hosting: { section: 'hosting', control: 'select', choices: ['github', 'server'], default: 'github' },
		hosting_company: textarea('hosting', { when: { key: 'hosting', in: ['server'] } }),
		statistics: text('hosting'),
		supervisory_authority: text('hosting'),
	},
};

/* every value is a text */
const node = { o: Object.fromEntries(Object.keys(additions.fields).map((name) => [name, 's'])) };

export const legal = { node, additions };
