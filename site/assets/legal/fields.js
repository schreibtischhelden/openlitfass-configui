/* openLitfass config: imprint and privacy policy (#20): the fields of the
   Legal page. No DOM. */

const LEGAL_PAGE = 'legal';
const LEGAL_FIELDS = [
	{
		name: 'name',
		placeholder: 'Erika Mustermann or Kiezverein e. V.',
		hint: 'Person or organisation that runs the site; for an association, also name who represents it.',
	},
	{
		name: 'address',
		placeholder: 'Musterstraße 1\n13086 Berlin',
		hint: 'A postal address where you can be reached; no PO box.',
	},
	{ name: 'e-mail', placeholder: 'kontakt@example.org' },
	{ name: 'phone', hint: 'Optional, if the e-mail address is the only fast way to reach you.' },
	{ name: 'responsible_person', placeholder: 'Erika Mustermann' },
	{ name: 'responsible_address', hint: 'Leave empty if it is the address above.' },
	{ name: 'hosting', hint: 'Who delivers the pages and so sees the visitors’ IP addresses.' },
	{
		name: 'hosting_company',
		placeholder: 'Beispiel Hosting GmbH, Serverweg 2, 10115 Berlin',
		hint: 'Name and address of the hosting company, for a server of your own; empty if you run the server yourself.',
	},
	{
		name: 'statistics',
		placeholder: 'Plausible Analytics',
		hint: 'Only if site/custom-script.js loads a statistics tool: its name. The template then asks you to describe it.',
	},
	{
		name: 'supervisory_authority',
		placeholder: 'Berliner Beauftragte für Datenschutz und Informationsfreiheit',
		hint: 'Optional: the data protection authority of your federal state.',
	},
];
const LEGAL_URLS = { impressum: 'impressum.html', datenschutz: 'datenschutz.html' };

export { LEGAL_FIELDS, LEGAL_PAGE, LEGAL_URLS };
