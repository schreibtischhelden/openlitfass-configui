/* English texts of the form of the Legal page, keyed by field; see
   docs/schema.md. The pages it writes are German (legal/templates.js). */

/** @type {import('../t.js').Texts} */
export const legal = {
	'legal.section.operator.title': 'Who runs the site',
	'legal.section.operator.intro': 'Both pages name who runs the site.',
	'legal.section.operator.docs': 'Imprint and privacy in the docs',
	'legal.section.operator.docsPage': 'config-ui#imprint-and-privacy',
	'legal.section.content.title': 'Responsible for the content',
	'legal.section.content.intro':
		'Only needed if the site publishes journalistic or editorial content of its own, such as articles (§ 18 Abs. 2 MStV); leave it empty for a plain calendar.',
	'legal.section.content.docs': 'Legal pages in the docs',
	'legal.section.content.docsPage': 'theming#legal-pages',
	'legal.section.content.empty': 'Only for journalistic or editorial content of your own',
	'legal.section.hosting.title': 'Hosting and statistics',
	'legal.section.hosting.intro': 'The privacy policy names who delivers the pages and counts visitors.',
	'legal.section.hosting.docs': 'Legal pages in the docs',
	'legal.section.hosting.docsPage': 'theming#legal-pages',

	'legal.name.label': 'Name',
	'legal.name.hint': 'Person or organisation that runs the site; for an association, also name who represents it.',
	'legal.name.example': 'Erika Mustermann or Musterverein e. V.',
	'legal.address.label': 'Address',
	'legal.address.hint': 'A postal address where you can be reached; no PO box.',
	'legal.address.example': 'Musterstraße 1, 99999 Musterstadt',
	'legal.e-mail.label': 'E-mail',
	'legal.e-mail.example': 'kontakt@musterstadt.example',
	'legal.phone.label': 'Phone',
	'legal.phone.hint': 'Optional, if the e-mail address is the only fast way to reach you.',

	'legal.responsible_person.label': 'Responsible person',
	'legal.responsible_person.example': 'Erika Mustermann',
	'legal.responsible_address.label': 'Responsible address',
	'legal.responsible_address.hint': 'Leave empty if it is the address above.',

	'legal.hosting.label': 'Hosting',
	'legal.hosting.hint': 'Who delivers the pages and so sees the visitors’ IP addresses.',
	'legal.hosting.choice.github': 'GitHub Pages',
	'legal.hosting.choice.server': 'A server of your own or a hosting company',
	'legal.hosting_company.label': 'Hosting company',
	'legal.hosting_company.hint':
		'Name and address of the hosting company, for a server of your own; empty if you run the server yourself.',
	'legal.hosting_company.example': 'Beispiel Hosting GmbH, Musterstraße 42, 99999 Musterstadt',
	'legal.statistics.label': 'Statistics',
	'legal.statistics.hint':
		'Only if site/custom-script.js loads a statistics tool: its name, which the template then asks you to describe.',
	'legal.statistics.example': 'Plausible Analytics',
	'legal.supervisory_authority.label': 'Supervisory authority',
	'legal.supervisory_authority.hint': 'Optional: the data protection authority of your federal state.',
	'legal.supervisory_authority.example': 'Landesbeauftragte für Datenschutz Musterland',
};
