/* openLitfass config: imprint and privacy policy (#20): the texts.

   German templates for site/impressum.html and datenschutz.html (text in
   site/<name>.md), built from a few fields. They describe what the openLitfass front end does
   (web/js: no cookies, settings in localStorage, map tiles and event
   images only on request); everything else is up to the instance. */

/* user input as plain Markdown text: no formatting, links, lists or HTML.
   Showdown takes backslash escapes for these characters; the others
   become entities, which it passes through. */
function mdText(text) {
	return String(text || '')
		.trim()
		.replace(/([\\`*_[\]#!])/g, '\\$1')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/\|/g, '&#124;')
		.replace(/~/g, '&#126;')
		.replace(/^(\d+)\./, '$1\\.')
		.replace(/^([-+])/, '\\$1');
}

function mdLines(text) {
	return String(text || '')
		.split(/\r?\n/)
		.map((line) => mdText(line))
		.filter(Boolean)
		.join(HARD_BREAK);
}

/* lines of one block (an address), joined with Markdown hard breaks */
const HARD_BREAK = '  \n';
function mdBlock(lines) {
	return lines.filter(Boolean).join(HARD_BREAK);
}

function mdMail(address) {
	const mail = String(address || '').trim();
	return /^[^\s@<>()[\]]+@[^\s@<>()[\]]+\.[^\s@<>()[\]]+$/.test(mail) ? `[${mail}](mailto:${mail})` : mdText(mail);
}

function imprintMarkdown(v) {
	const out = [
		'# Impressum',
		'',
		'## Angaben gemäß § 5 DDG',
		'',
		mdBlock([mdText(v.name) || '[Name]', mdLines(v.address) || '[Anschrift]']),
		'',
		'## Kontakt',
		'',
	];
	out.push(mdBlock([`E-Mail: ${mdMail(v.email) || '[E-Mail-Adresse]'}`, v.phone ? `Telefon: ${mdText(v.phone)}` : '']));
	if (v.responsible) {
		out.push(
			'',
			'## Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV',
			'',
			mdBlock([mdText(v.responsible), mdLines(v.responsibleAddress) || mdLines(v.address)]),
		);
	}
	out.push(
		'',
		'## Termine',
		'',
		'Die Termine stammen von den Websites der Veranstalter und werden automatisch übernommen. Für ihre Richtigkeit sind die jeweiligen Veranstalter verantwortlich.',
	);
	return `${out.join('\n')}\n`;
}

/* who delivers the pages and what their server learns */
function hostingLines(v) {
	if (v.hosting === 'github') {
		return [
			'Die Website wird über GitHub Pages bereitgestellt, einen Dienst der GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. ' +
				'Beim Aufruf jeder Seite verarbeitet GitHub technisch notwendige Daten – deine IP-Adresse, Datum und Uhrzeit, die aufgerufene Adresse und Angaben zu deinem Browser –, um die Seite auszuliefern und vor Missbrauch zu schützen. ' +
				'Dabei können Daten in die USA übermittelt werden; GitHub ist als Teil von Microsoft unter dem EU-US Data Privacy Framework zertifiziert. ' +
				'Mehr dazu in der [Datenschutzerklärung von GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).',
		];
	}
	return [
			(v.hostingCompany ? `Die Website liegt bei ${mdText(v.hostingCompany.replace(/\s*\r?\n\s*/g, ', '))}. ` : '') +
				'Beim Aufruf jeder Seite verarbeitet der Server technisch notwendige Daten – deine IP-Adresse, Datum und Uhrzeit, die aufgerufene Adresse und Angaben zu deinem Browser –, um die Seite auszuliefern und vor Missbrauch zu schützen. ' +
				'**[Ergänze, ob diese Daten in Protokolldateien gespeichert werden und wann sie gelöscht werden.]**',
	];
}

/* what the front end of the core does, the same for every instance */
function frontEndLines() {
	return [
		'## Keine Cookies, Einstellungen im Browser',
		'',
		'Die Website setzt keine Cookies. Deine Einstellungen, etwa für das Farbschema, Karten und Bilder, speichert sie nur im lokalen Speicher deines Browsers (localStorage); sie werden nicht übertragen. Du kannst sie in deinem Browser jederzeit löschen.',
		'',
		'## Karten',
		'',
		'Kartenausschnitte werden erst geladen, wenn du „Karte anzeigen“ wählst oder es in den Einstellungen so festlegst. ' +
			'Dann lädt dein Browser Kartenbilder von OpenStreetMap (OpenStreetMap Foundation, St John’s Innovation Centre, Cowley Road, Cambridge, CB4 0WS, Vereinigtes Königreich), deren Server dabei deine IP-Adresse erhält. ' +
			'Mehr dazu in der [Datenschutzerklärung der OpenStreetMap Foundation](https://osmfoundation.org/wiki/Privacy_Policy).',
		'',
		'## Bilder der Veranstalter',
		'',
		'Bilder zu Terminen werden nur auf deinen Wunsch oder nach deiner Einstellung geladen, und zwar direkt vom Server des jeweiligen Veranstalters. Dieser erhält dabei deine IP-Adresse, aber nicht die Adresse der Seite, auf der du das Bild ansiehst.',
		'',
	];
}

function statisticsLines(v) {
	if (!v.statistics) return [];
	return [
			'## Statistik',
			'',
			'Um zu sehen, wie die Website genutzt wird, setzt sie ' +
				mdText(v.statistics) +
				' ein. ' +
				'**[Ergänze, welche Daten dabei verarbeitet werden, durch wen, wo und auf welcher Rechtsgrundlage, und wie man widersprechen kann.]**',
			'',
	];
}

function rightsLines(v) {
	return [
		'## Deine Rechte',
		'',
		'Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21). Schreib dazu an die oben genannte Adresse. ' +
			'Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO)' +
			(v.authority ? `, zum Beispiel bei: ${mdText(v.authority)}` : '') +
			'.',
	];
}

function privacyMarkdown(v) {
	const out = [
		'# Datenschutzerklärung',
		'',
		'## Verantwortlich',
		'',
		mdBlock([
			mdText(v.name) || '[Name]',
			mdLines(v.address) || '[Anschrift]',
			`E-Mail: ${mdMail(v.email) || '[E-Mail-Adresse]'}`,
		]),
		'',
		'## Aufruf der Website',
		'',
		...hostingLines(v),
		'',
		'Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren und zuverlässigen Bereitstellung der Website (Art. 6 Abs. 1 lit. f DSGVO).',
		'',
		...frontEndLines(),
		...statisticsLines(v),
		'## Links',
		'',
		'Links zu Veranstaltern und anderen Websites führen zu Angeboten, für die deren Betreiber verantwortlich sind.',
		'',
		...rightsLines(v),
	];
	return `${out.join('\n')}\n`;
}

export { imprintMarkdown, privacyMarkdown };
