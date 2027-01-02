/* openLitfass config: the Legal page: imprint and privacy policy (#20). */
import { downloadBlob, downloadZip } from '../downloads.js';
import { forgetDraft, keepDraft, readDraft } from '../drafts.js';
import { button, el } from '../elements.js';
import { createForm } from '../form/form.js';
import { fromDraft } from '../form/plaindraft.js';
import { resultBar } from '../resultbar.js';
import { fileState } from '../resulttext.js';
import { pageSchema } from '../schema/pagekinds.js';
import { savePage } from '../sitepages/check.js';
import { instancePage, withoutHeadingIds } from '../sitepages/render.js';
import * as WS from '../workspace.js';
import { existingNote, LEGAL_URLS, LINKS, linksQuestion, otherLinks } from './rules.js';
import { imprintMarkdown, privacyMarkdown } from './templates.js';

const LEGAL_PAGE = 'legal';
const REFRESH_DELAY = 150;
const schema = pageSchema(LEGAL_PAGE);
const source = (stem) => `${WS.PAGES_DIR + stem}.md`;

/* the values of the form, as the templates take them */
function values(form) {
	const fields = form.values();
	const get = (name) => fields[name] || '';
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

/* the Markdown of the two pages, by file name without ending */
function pages(lg) {
	const v = values(lg.form);
	return { impressum: imprintMarkdown(v), datenschutz: privacyMarkdown(v) };
}

function showError(lg, error) {
	lg.status.textContent = error.message;
}

/* the files of the instance that adding the pages replaces */
function replacedFiles(md) {
	const stems = Object.keys(md);
	return stems
		.filter((stem) => WS.has(source(stem)) && WS.text(source(stem)) !== md[stem])
		.map(source)
		.concat(stems.map((stem) => WS.htmlPath(source(stem))).filter((path) => WS.has(path)));
}

/* points imprintUrl and privacyUrl of instance.json to the pages, after
   asking if they point elsewhere; returns what to tell about it */
function linkPages() {
	const inst = WS.get('instance.json');
	if (!inst) return ['The loaded instance has no instance.json; set imprintUrl and privacyUrl there.'];
	const other = otherLinks(inst);
	if (other.length && !window.confirm(linksQuestion(inst, other))) return [];
	WS.save('instance.json', Object.assign({}, inst, LINKS));
	return ['imprintUrl and privacyUrl in instance.json point to them.'];
}

function addToInstance(lg) {
	const md = pages(lg);
	const stems = Object.keys(md);
	const replace = replacedFiles(md);
	if (
		replace.length &&
		!window.confirm(
			`Replace ${replace.join(', ')} in the loaded instance? Changes made to them on the Pages page or by hand are lost.`,
		)
	)
		return;
	// the links first: the footer of the HTML pages is made from them
	const notes = linkPages();
	Promise.all(stems.map((stem) => savePage(source(stem), md[stem])))
		.then(() => {
			lg.status.textContent = [
				`Saved ${stems.map((stem) => `${WS.htmlPath(source(stem))} (from ${source(stem)})`).join(' and ')}.`,
			]
				.concat(notes)
				.join(' ');
		})
		.catch((error) => showError(lg, error));
}

function renderBar(lg) {
	const bar = lg.bar;
	if (!bar) return;
	bar.textContent = '';
	bar.classList.add('cfg-import');
	const startOverButton = button('Start over', () => startOver(lg));
	if (!WS.active()) {
		bar.append(
			startOverButton,
			' Your input is kept in this browser. Download the two pages, or ',
			el('a', { href: '.', text: 'load your instance on the start page' }),
			' to add them to it.',
		);
		return;
	}
	const existing = Object.keys(LEGAL_URLS)
		.map((stem) => `site/${stem}.html`)
		.filter((path) => WS.has(path));
	bar.append(
		`Instance “${WS.instanceName()}”${existingNote(existing)}`,
		button('Add to the instance', () => addToInstance(lg)),
		' ',
		startOverButton,
		' ',
		button('Download all (ZIP)', () => downloadZip(lg.status)),
		' ',
		el('a', { href: '.', text: 'Overview' }),
	);
}

function downloadHtml(lg, stem) {
	instancePage(pages(lg)[stem])
		.then((html) => {
			downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${stem}.html`);
			lg.status.textContent = `Downloaded ${stem}.html; put it into site/ and set ${
				stem === 'impressum' ? 'imprintUrl' : 'privacyUrl'
			} to “${LEGAL_URLS[stem]}”.`;
		})
		.catch((error) => showError(lg, error));
}

function downloadMarkdown(lg, stem) {
	downloadBlob(new Blob([pages(lg)[stem]], { type: 'text/markdown;charset=utf-8' }), `${stem}.md`);
	lg.status.textContent = `Downloaded ${stem}.md; keep it next to the HTML in site/ to edit the page on the Pages page.`;
}

/* the state of the two pages in the bar */
function showState(lg) {
	const v = values(lg.form);
	const untouched = !lg.touched && !v.name && !v.address && !v.email;
	lg.result.update({
		problems: lg.form.problems(),
		file: Object.keys(LEGAL_URLS)
			.map((stem) => `site/${stem}.html`)
			.join(', '),
		state: fileState({ instance: !!WS.active(), saved: false }),
		untouched: untouched,
	});
}

function showPreviews(lg) {
	const md = pages(lg);
	Promise.resolve(window.MarkdownPages.ready).then(() => {
		Object.keys(md).forEach((stem) => {
			lg.outputs[stem].innerHTML = window.MarkdownPages.toHtml(md[stem]);
			withoutHeadingIds(lg.outputs[stem]);
		});
	});
}

/* warnings, previews and the draft follow the fields, shortly after the
   last change */
function refresh(lg) {
	clearTimeout(lg.timer);
	lg.timer = setTimeout(() => {
		showState(lg);
		showPreviews(lg);
		keepDraft(LEGAL_PAGE, lg.form.values());
	}, REFRESH_DELAY);
}

function startOver(lg) {
	if (!window.confirm('Clear all fields of this page?')) return;
	forgetDraft(LEGAL_PAGE);
	lg.form.load({});
	lg.touched = false;
	lg.status.textContent = 'All fields cleared.';
	refresh(lg);
}

/* per page: its preview and its downloads, for the panel of the bar */
function outputsOf(lg) {
	return Object.keys(LEGAL_URLS).map((stem) => {
		const preview = el('div', { class: 'cfg-legal-preview' });
		lg.outputs[stem] = preview;
		return el('div', {}, [
			el('h3', {}, [el('code', { text: `site/${stem}.html` })]),
			preview,
			el('p', { class: 'cfg-actions' }, [
				button(`Download ${stem}.html`, () => downloadHtml(lg, stem)),
				button(`Download ${stem}.md`, () => downloadMarkdown(lg, stem)),
			]),
		]);
	});
}

/* puts the result bar in the place of [data-cfg-legal]; its Download gives
   both pages */
function attachBar(lg, box) {
	lg.result = resultBar(box, {
		download: () => Object.keys(LEGAL_URLS).forEach((stem) => downloadHtml(lg, stem)),
		reveal: () => lg.form.reveal(),
		preview: outputsOf(lg),
		previewLabel: 'Show pages',
	});
	lg.status = lg.result.message;
}

function setUpLegal(main, box) {
	const lg = {
		form: createForm(schema),
		bar: main.querySelector('[data-cfg-legal-bar]'),
		/* the bar and its message line, set by attachBar */
		result: null,
		status: null,
		outputs: {},
		timer: null,
		touched: false,
	};
	main.querySelector('[data-cfg-form]').append(lg.form.element);
	attachBar(lg, box);
	const edited = () => {
		lg.touched = true;
		refresh(lg);
	};
	lg.form.element.addEventListener('input', edited);
	lg.form.element.addEventListener('change', edited);
	const draft = readDraft(LEGAL_PAGE);
	if (draft) {
		const kept = fromDraft(schema, draft);
		lg.form.load(kept, { reveal: Object.keys(kept).some((name) => name !== 'hosting') });
	}
	refresh(lg);
	renderBar(lg);
	WS.onChange(() => renderBar(lg));
}

export { setUpLegal };
