/* openLitfass config: how the start page words a problem of the loaded
   instance (instancecheck.js): the file in plain words, the place in it,
   what to do (assets/messages.js) and what follows until then. Pure
   functions, no DOM. */
import { kindOf } from '../corecheck.js';
import { parsed, THEME } from '../instancefiles.js';
import { hasInput, messageOf, placeAt } from '../messages.js';
import { LATEST } from '../migrations.js';

const PAGE_NAMES = {
	'instance.json': 'Name and settings',
	'categories.json': 'Categories',
	'places.json': 'Places',
	'holidays.json': 'Holidays',
	[THEME]: 'Colours and logo',
};

/* what openLitfass does with a mistake in a file of each kind */
const UNTIL = {
	instance: 'openLitfass does not start until then.',
	categories: 'Every fetch run fails until then.',
	places: 'The site is not built until then.',
	source: 'openLitfass skips this source until then.',
	inbox: 'openLitfass leaves this event out until then.',
};

/* the name of the file in plain words; own: the file names itself */
function nameOf(path, files) {
	const obj = parsed(files, path);
	if (path.indexOf('sources/') === 0) {
		return obj?.label ? { name: String(obj.label), own: true } : { name: 'Source', own: false };
	}
	if (path.indexOf('inbox/') === 0) {
		return obj?.title ? { name: String(obj.title), own: true } : { name: 'Single event', own: false };
	}
	return { name: PAGE_NAMES[path] || 'Page', own: !!PAGE_NAMES[path] };
}

const sentence = (text) => {
	const trimmed = String(text).trim();
	const capital = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
	return /[.?!]$/.test(capital) ? capital : `${capital}.`;
};

/* ---------- by the type of the problem ---------- */

/* a problem of a field: its place, what to do and what follows until then */
function atField(problem, files, consequence) {
	const obj = parsed(files, problem.path);
	const cause = { path: problem.field, code: problem.code, values: problem.values };
	const kind = problem.kind;
	return { place: placeAt(kind, problem.field, obj), text: messageOf(kind, cause, obj), consequence };
}

const plain = (place, text, consequence) => ({ place, text, consequence });

const TYPES = {
	core: (p, files) => atField(p, files, UNTIL[p.kind]),
	json: (p) =>
		plain(
			[],
			'The file is not valid JSON, so openLitfass cannot read it. Correct it in a text editor, then add it again.',
			UNTIL[kindOf(p.path)] || '',
		),
	'format-invalid': (p) =>
		plain(
			['File format'],
			messageOf('instance', { path: 'schemaVersion', code: 'format-invalid', values: p.values }),
			UNTIL.instance,
		),
	'format-newer': (p) =>
		plain(
			['File format'],
			`The files have the format of openLitfass ${p.values.version}, newer than this config UI knows (${LATEST}). Fields it does not know are kept, but not checked: check them in the documentation.`,
			'',
		),
	'theme-names': (p) =>
		plain(
			['Colours'],
			`Some names no longer exist in openLitfass ${p.values.version}: ${p.values.names}. Rename them in a text editor, then add the file again.`,
			'These colours have no effect until then.',
		),
	category: (p, files) => atField(p, files, 'Until then such events get the fallback icon.'),
	'categories-missing': () =>
		plain(
			[],
			'The file is not loaded. Add it, or create it under Categories.',
			'Until then the categories of sources and single events cannot be checked.',
		),
	place: (p, files) => atField(p, files, 'Until then these events are not linked to a place.'),
	daylist: (p, files) => atField(p, files, UNTIL[p.kind] || ''),
	holidays: (p, files) =>
		atField(p, files, 'Until then openLitfass cannot read the day lists and does not update the single events.'),
	html: (p) =>
		plain(
			[],
			`${sentence(`The file ${p.detail}`)} Open the page and save it.`,
			'Until then the site shows the old page, or none.',
		),
};

/* the field of the form a problem is about, '' if it is about none */
function fieldOf(problem, files) {
	const { path, kind, field, code } = /** @type {Record<string, string | undefined>} */ (problem);
	if (!field || code === 'unknown') return '';
	return hasInput(kind, field, parsed(files, path)) ? field : '';
}

/* the words of the link: the file and, for a field, the way to it below the
   section */
function linkText(target, place, field) {
	if (field) {
		const names = (place.length > 1 ? place.slice(1) : place).filter((name) => name !== target);
		return `Go to ${[target, ...names].join(', ')}`;
	}
	return `Go to ${target}`;
}

/**
 * @param {{ path: string, type: string, kind?: string, field?: string, code?: string }} problem as instancecheck.js
 *   reports it
 * @param {Record<string, string>} files the loaded instance
 * @returns {{ name: string, file: string, place: string, text: string, consequence: string, field: string, link: string }}
 *   text: what to do, as at the field; field: the path the link leads to, '' for
 *   the page of the file
 */
function describeProblem(problem, files) {
	const { name, own } = nameOf(problem.path, files);
	const { place, text, consequence } = TYPES[problem.type](problem, files);
	const field = fieldOf(problem, files);
	return {
		name: name,
		file: problem.path,
		place: place.join(' › '),
		text: text,
		consequence: consequence,
		field: field,
		link: linkText(own ? name : problem.path, place, field),
	};
}

export { describeProblem };
