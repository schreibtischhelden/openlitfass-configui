/* openLitfass config: how the start page words a problem of the loaded
   instance (instancecheck.js): the file in plain words, the place in it,
   what is wrong, what to do and what follows until then. Pure functions, no
   DOM. */
import { kindOf } from '../corecheck.js';
import { parsed, THEME } from '../instancefiles.js';
import { LATEST } from '../migrations.js';
import { fieldPlace } from './fieldplaces.js';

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

/* ---------- what the core refuses in a file ---------- */

/* the entry of places.json or categories.json a message is about */
function entryName(files, path, id) {
	const list = parsed(files, path)?.places;
	const found = Array.isArray(list) ? list.find((p) => p?.id === id) : null;
	return found?.name || id;
}

/** @type {[RegExp, string][]} */
const PLACE_FIELDS = [
	[/^the url/, 'Website'],
	[/^the type/, 'Type'],
	[/^origin/, 'Sources of the details'],
	[/hours/, 'Hours OSM'],
	[/ref /, 'Refs'],
];

/** pattern of a message of corecheck.js and the place of the match
 * @type {[RegExp, (m: RegExpExecArray, kind: string, name: (id: string) => string) => string[]][]} */
const CORE_PLACES = [
	[/^unknown field “([^”]+)”/, (m, kind) => fieldPlace(kind, m[1])],
	[/^unknown time zone/, (_m, kind) => fieldPlace(kind, 'timezone')],
	[/^unknown (?:preset)|^the preset/, (_m, kind) => fieldPlace(kind, 'preset')],
	[/^unknown type/, (_m, kind) => fieldPlace(kind, 'type')],
	[/^area: “(\w+)”/, (m, kind) => fieldPlace(kind, `area.${m[1]}`)],
	[/^place type (\d+)/, (m) => ['Place types', `type ${m[1]}`]],
	[/^place (\d+)(?: \((.*)\))?: the id/, (m) => ['Places', m[2] || `place ${m[1]}`, 'ID']],
	[/^place “([^”]*)” has no name/, (m, _kind, name) => ['Places', name(m[1]), 'Place name']],
	[
		/^place “([^”]*)”: (.*)/,
		(m, _kind, name) => {
			const field = PLACE_FIELDS.find(([pattern]) => pattern.test(m[2]));
			return ['Places', name(m[1])].concat(field ? [field[1]] : []);
		},
	],
	[/^the place id “([^”]*)”/, (m, _kind, name) => ['Places', name(m[1]), 'ID']],
	[/^the ref “/, () => ['Places', 'Refs']],
	[/^category (\d+)/, (m) => ['Categories', `category ${m[1]}`, 'Category name']],
	[/^category “([^”]+)”(.*)/, (m) => ['Categories', m[1], /icon/.test(m[2]) ? 'Icon' : 'Group']],
	[/^the fallback/, (_m, kind) => fieldPlace(kind, 'fallback')],
	[/^repeat: unknown weekday|^repeat needs/, (_m, kind) => fieldPlace(kind, 'repeat.weekdays')],
	[/^repeat: a season/, (_m, kind) => fieldPlace(kind, 'repeat.until')],
	[/^repeat: “(\w+)”/, (m, kind) => fieldPlace(kind, `repeat.${m[1]}`)],
	[/^“([^”]+)”/, (m, kind) => fieldPlace(kind, m[1])],
];

function corePlace(files, path, kind, detail) {
	const name = (id) => entryName(files, path, id);
	for (const [pattern, place] of CORE_PLACES) {
		const match = pattern.exec(detail);
		if (match) return place(match, kind, name);
	}
	return [];
}

function coreTodo(detail) {
	if (/^unknown field/.test(detail)) return 'Rename or remove it in a text editor, then add the file again.';
	if (/ is missing$|has no |needs /.test(detail)) return 'Enter the missing value.';
	if (/used twice|is used by|listed twice/.test(detail)) return 'Keep only one of them.';
	return 'Correct the value.';
}

/* ---------- names that are not in the instance ---------- */

/* where the source or inbox file at path holds the reference `where` */
function refPlace(path, where) {
	const kind = kindOf(path);
	const entry = /^category (map|rule) (“.*”)$/.exec(where);
	if (entry) return ['Filters', entry[1] === 'map' ? 'Category map' : 'Category rules', entry[2]];
	const places = {
		'allowed categories': ['Filters', 'Allowed categories'],
		'mapping default': ['Field mapping', 'category', 'Default'],
		'placeRef default': ['Field mapping', 'placeRef', 'Default'],
		category: ['Event', 'Category'],
		'additional dates': ['Recurring event', 'Additional dates'],
		except: ['Recurring event', 'Except'],
		place: fieldPlace(kind, 'place'),
	};
	return places[where] || [where];
}

/* ---------- by the type of the problem ---------- */

const TYPES = {
	core: (p, files) => ({
		place: corePlace(files, p.path, p.kind, p.detail),
		// the place already says which group it is
		text: `${sentence(p.detail.replace(/^(area|repeat): /, ''))} ${coreTodo(p.detail)} ${UNTIL[p.kind]}`,
	}),
	json: (p) => ({
		place: [],
		text: `The file is not valid JSON, so openLitfass cannot read it. Correct it in a text editor, then add it again. ${UNTIL[kindOf(p.path)] || ''}`.trim(),
	}),
	'format-invalid': (p) => ({
		place: ['File format'],
		text: `“schemaVersion” is ${JSON.stringify(p.value)}, which is not a version. Set it to a version such as “${LATEST}” in a text editor, then add the file again. ${UNTIL.instance}`,
	}),
	'format-newer': (p) => ({
		place: ['File format'],
		text: `The files have the format of openLitfass ${p.value}, newer than this config UI knows (${LATEST}). Fields it does not know are kept, but not checked: check them in the documentation.`,
	}),
	'theme-names': (p) => ({
		place: ['Colours'],
		text: `Some names no longer exist in openLitfass ${p.value}: ${p.detail}. Rename them in a text editor, then add the file again. These colours have no effect until then.`,
	}),
	category: (p) => ({
		place: refPlace(p.path, p.where),
		text: `The category “${p.value}” does not exist in this instance. Choose an existing category or add “${p.value}” under Categories. Until then such events get the fallback icon.`,
	}),
	'categories-missing': () => ({
		place: [],
		text: 'The file is not loaded. Add it, or create it under Categories. Until then the categories of sources and single events cannot be checked.',
	}),
	place: (p) => ({
		place: refPlace(p.path, p.where),
		text: `places.json has no place with the id or ref “${p.value}”. Choose an existing place or add it under Places. Until then these events are not linked to a place.`,
	}),
	daylist: (p) => ({
		place: refPlace(p.path, p.where),
		text: `“${p.value}” is neither a day nor a day list in holidays.json. Enter a date or add the list under Holidays. ${UNTIL[kindOf(p.path)] || ''}`.trim(),
	}),
	holidays: (p) => ({
		place: ['Day lists'],
		text: `${sentence(p.detail)} Correct the list. Until then openLitfass cannot read the day lists and does not update the single events.`,
	}),
	html: (p) => ({
		place: [],
		text: `${sentence(`The file ${p.detail}`)} Open the page and save it. Until then the site shows the old page, or none.`,
	}),
};

/**
 * @param {{ path: string, type: string }} problem as instancecheck.js reports it
 * @param {Record<string, string>} files the loaded instance
 * @returns {{ name: string, file: string, place: string, text: string, link: string }}
 *   link: the words of the link to the page of the file
 */
function describeProblem(problem, files) {
	const { name, own } = nameOf(problem.path, files);
	const { place, text } = TYPES[problem.type](problem, files);
	const target = own ? name : problem.path;
	const section = place[0] && place[0] !== target ? `${place[0]} of ` : '';
	return { name: name, file: problem.path, place: place.join(' › '), text: text, link: `Go to ${section}${target}` };
}

export { describeProblem };
