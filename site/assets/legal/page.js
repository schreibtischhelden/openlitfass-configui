/* openLitfass config: the Legal page: imprint and privacy policy (#20). */
import { downloadBlob, downloadZip } from '../downloads.js';
import { DRAFT_PREFIX } from '../drafts.js';
import { button, el } from '../elements.js';
import { decorate, getValue, setValue } from '../formfields.js';
import { savePage } from '../sitepages/check.js';
import { instancePage, withoutHeadingIds } from '../sitepages/render.js';
import * as WS from '../workspace.js';
import { LEGAL_FIELDS, LEGAL_PAGE, LEGAL_URLS } from './fields.js';
import { imprintMarkdown, privacyMarkdown } from './templates.js';

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
function setUpLegal(main, box) {
	const draftKey = DRAFT_PREFIX + LEGAL_PAGE;
	const bar = main.querySelector('[data-cfg-legal-bar]');
	const warnings = el('ul', { class: 'cfg-warnings', hidden: '' });
	const status = el('span', { class: 'cfg-status', role: 'status' });
	const outputs = {};

	decorate(main, LEGAL_FIELDS);
	main.addEventListener('mdp:form-submit', (event) => event.preventDefault());

	function values() {
		const get = (name) => getValue(main, name) || '';
		return {
			name: get('name'),
			address: get('address'),
			email: get('e-mail'),
			phone: get('phone'),
			responsible: get('responsible_person'),
			responsibleAddress: get('responsible_address'),
			hosting: get('hosting') || 'github',
			hostingCompany: get('hosting_company'),
			statistics: get('statistics'),
			authority: get('supervisory_authority'),
		};
	}

	function pages() {
		const v = values();
		return { impressum: imprintMarkdown(v), datenschutz: privacyMarkdown(v) };
	}

	function addToInstance() {
		const md = pages();
		const stems = Object.keys(md);
		const source = (stem) => `${WS.PAGES_DIR + stem}.md`;
		const replace = stems
			.filter((stem) => WS.has(source(stem)) && WS.text(source(stem)) !== md[stem])
			.map(source)
			.concat(stems.map((stem) => WS.htmlPath(source(stem))).filter((path) => WS.has(path)));
		if (
			replace.length &&
			!window.confirm(
				'Replace ' +
					replace.join(', ') +
					' in the loaded instance? Changes made to them on the Pages page or by hand are lost.',
			)
		)
			return;
		const notes = [];
		// the links first: the footer of the HTML pages is made from them
		const inst = WS.get('instance.json');
		if (inst) {
			const links = { imprintUrl: LEGAL_URLS.impressum, privacyUrl: LEGAL_URLS.datenschutz };
			const other = Object.keys(links).filter((key) => inst[key] && inst[key] !== links[key]);
			if (
				!other.length ||
				window.confirm(
					'instance.json links ' +
						other.map((key) => `${key} to “${inst[key]}”`).join(' and ') +
						'. Point ' +
						(other.length === 1 ? 'it' : 'them') +
						' to the new pages?',
				)
			) {
				WS.save('instance.json', Object.assign({}, inst, links));
				notes.push('imprintUrl and privacyUrl in instance.json point to them.');
			}
		} else {
			notes.push('The loaded instance has no instance.json; set imprintUrl and privacyUrl there.');
		}
		Promise.all(stems.map((stem) => savePage(source(stem), md[stem])))
			.then(() => {
				status.textContent = [
					`Saved ${stems.map((stem) => `${WS.htmlPath(source(stem))} (from ${source(stem)})`).join(' and ')}.`,
				]
					.concat(notes)
					.join(' ');
			})
			.catch((error) => {
				status.textContent = error.message;
			});
	}

	function renderBar() {
		if (!bar) return;
		bar.textContent = '';
		bar.classList.add('cfg-import');
		if (!WS.active()) {
			bar.append(
				'Your input is kept in this browser. Download the two pages below, or ',
				el('a', { href: '.', text: 'load your instance on the start page' }),
				' to add them to it.',
			);
			return;
		}
		const existing = Object.keys(LEGAL_URLS)
			.map((stem) => `site/${stem}.html`)
			.filter((path) => WS.has(path));
		bar.append(
			'Instance “' +
				WS.instanceName() +
				'”' +
				(existing.length
					? ' already has ' +
						existing.join(' and ') +
						'; adding replaces ' +
						(existing.length === 1 ? 'it' : 'them') +
						'. '
					: '. '),
			button('Add to the instance', addToInstance),
			' ',
			button('Download all (ZIP)', () => downloadZip(status)),
			' ',
			el('a', { href: '.', text: 'Overview' }),
		);
	}

	function downloadHtml(stem) {
		instancePage(pages()[stem])
			.then((html) => {
				downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${stem}.html`);
				status.textContent =
					'Downloaded ' +
					stem +
					'.html; put it into site/ and set ' +
					(stem === 'impressum' ? 'imprintUrl' : 'privacyUrl') +
					' to “' +
					LEGAL_URLS[stem] +
					'”.';
			})
			.catch((error) => {
				status.textContent = error.message;
			});
	}

	function downloadMarkdown(stem) {
		downloadBlob(new Blob([pages()[stem]], { type: 'text/markdown;charset=utf-8' }), `${stem}.md`);
		status.textContent = `Downloaded ${stem}.md; keep it next to the HTML in site/ to edit the page on the Pages page.`;
	}

	Object.keys(LEGAL_URLS).forEach((stem) => {
		const preview = el('div', { class: 'cfg-legal-preview' });
		outputs[stem] = preview;
		box.append(
			el('h3', {}, [el('code', { text: `site/${stem}.html` })]),
			preview,
			el('p', { class: 'cfg-actions' }, [
				button(`Download ${stem}.html`, () => downloadHtml(stem), 'cfg-button cfg-primary'),
				button(`Download ${stem}.md`, () => downloadMarkdown(stem)),
			]),
		);
	});
	box.insertBefore(warnings, box.firstChild);
	box.appendChild(
		el('p', { class: 'cfg-actions' }, [
			button('Start over', () => {
				if (!window.confirm('Clear all fields of this page?')) return;
				try {
					localStorage.removeItem(draftKey);
				} catch {}
				main.querySelectorAll('form').forEach((form) => form.reset());
				refresh();
			}),
			status,
		]),
	);

	let timer = null;
	function refresh() {
		clearTimeout(timer);
		timer = setTimeout(() => {
			const v = values();
			const problems = [];
			if (!v.name) problems.push('Name: who runs the site is required.');
			if (!v.address) problems.push('Address: a postal address is required.');
			if (!v.email) problems.push('E-mail: an address for fast contact is required.');
			else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
				problems.push(`E-mail: “${v.email}” does not look like an e-mail address.`);
			if (v.hosting === 'github' && v.hostingCompany)
				problems.push('Hosting company is only used for a server of your own; it is left out for GitHub Pages.');
			warnings.textContent = '';
			problems.forEach((p) => warnings.appendChild(el('li', { text: p })));
			warnings.hidden = !problems.length;
			const md = pages();
			Promise.resolve(window.MarkdownPages.ready).then(() => {
				Object.keys(md).forEach((stem) => {
					outputs[stem].innerHTML = window.MarkdownPages.toHtml(md[stem]);
					withoutHeadingIds(outputs[stem]);
				});
			});
			const draft = {};
			LEGAL_FIELDS.forEach((d) => {
				draft[d.name] = getValue(main, d.name);
			});
			try {
				localStorage.setItem(draftKey, JSON.stringify(draft));
			} catch {}
		}, 150);
	}
	main.addEventListener('input', refresh);
	main.addEventListener('change', refresh);

	let draft = null;
	try {
		draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
	} catch {}
	if (draft) Object.keys(draft).forEach((name) => setValue(main, name, draft[name]));
	refresh();
	renderBar();
	WS.onChange(renderBar);
}

export { setUpLegal };
