/* openLitfass config: sources/<name>.json: what the schema alone cannot say
   about a file. No DOM. */
import { authEnvCode, sourceLanguageProblems } from '../../corecheck.js';
import { messageOf } from '../../messages.js';
import { missingRefs } from '../../missingrefs.js';
import { hoursProblem } from '../../openinghours.js';
import { RE } from '../../patterns.js';
import { isBlank } from '../../schema/values.js';
import { fileStem } from '../../strings.js';
import { addressProblem, requestProblems } from './requests.js';

/** @typedef {import('../../form/checks.js').Problem} Problem */
/** @typedef {{ names: string[], from: string } | null} Known Names of the instance and where they are from, null if unknown. */

const MAPPED_TYPES = ['rss', 'json', 'html'];

/* a value of another type is left to the check of the types */
const listOf = (value) => (Array.isArray(value) ? value : []);
const objectOf = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const textOf = (value) => (typeof value === 'string' ? value : '');

/** @param {string} path @param {string} text @returns {Problem[]} */
const problem = (path, text) => (text ? [{ path, text }] : []);

/* a problem in the words the check of a loaded instance uses as well */
const said = (path, code, values) => ({ path, text: messageOf('source', { path, code, values }) });

/* authEnv names a variable, never holds the credentials (core: config.ValidateAuthEnv) */
function authEnvProblems({ authEnv, preset, url }) {
	const name = textOf(authEnv);
	if (!name) return [];
	const needsHttps = !preset && !/^https:\/\/[^/?#]/i.test(textOf(url));
	const code = authEnvCode(name) || (needsHttps ? 'auth-https' : '');
	return code ? [said('authEnv', code)] : [];
}

function permissionProblem({ permission, ignoreRobots, ignoreTdm, ignoreNoindex, authEnv }) {
	if (permission) return '';
	if (ignoreRobots || ignoreTdm || ignoreNoindex)
		return 'Enter in “Permission” who allowed it and when: an Ignore box is ticked.';
	return authEnv ? 'Enter in “Permission” who granted access and when: “Credentials variable” is set.' : '';
}

/** @returns {Problem[]} */
function areaProblems(area) {
	const { lat, lng, radiusKm } = objectOf(area);
	const missing = Object.entries({ lat, lng, radiusKm }).filter(([, value]) => isBlank(value));
	if (missing.length === 3) return [];
	if (missing.length) return [{ ...said(`area.${missing[0][0]}`, 'area-incomplete'), group: true }];
	return radiusKm > 0 ? [] : [said('area.radiusKm', 'radius')];
}

/* what every source is checked for, with a preset or without */
function commonProblems(file) {
	const { homepage, hours, categories } = file;
	const wrongHours = textOf(hours).trim() && hoursProblem(hours);
	// the pattern of the field covers what is no tag
	const repeated = sourceLanguageProblems(textOf(file.language), file.translations).filter(
		({ code }) => code !== 'pattern',
	);
	return [
		...repeated.map(({ path, code, values }) => said(path, code, values)),
		...problem('permission', permissionProblem(file)),
		...authEnvProblems(file),
		...problem(
			'homepage',
			homepage && !RE.url.test(homepage) ? 'Enter “Homepage” as a full address that starts with https://.' : '',
		),
		...problem('hours', wrongHours ? `Correct “Opening hours”: ${wrongHours}.` : ''),
		...areaProblems(file.area),
		...problem(
			'categories',
			categories ? 'Move “Allowed categories” to the category filter: the field is deprecated.' : '',
		),
	];
}

/**
 * The parameters against the preset; without one the core does not know it.
 *
 * @param {Record<string, any>} file
 * @param {{ byName: Record<string, any>, loaded: boolean }} presets
 * @returns {Problem[]}
 */
function presetProblems({ preset: name, params }, { byName, loaded }) {
	const preset = byName[name];
	if (!preset) return loaded ? [said('preset', 'preset-unknown', { value: name })] : [];
	const known = preset.params || {};
	const given = objectOf(params);
	return [
		...Object.entries(known)
			.filter(([key, { required }]) => required && !given[key])
			.map(([key, { label }]) => said(`params.${key}`, 'preset-required', { name: label || key })),
		...Object.keys(given)
			.filter((key) => !Object.hasOwn(known, key))
			.map((key) => said(`params.${key}`, 'preset-param', { value: key })),
	];
}

/* what only one type of source is checked for */
const OF_TYPE = {
	wcs: ({ wcsTypeIds, url }) => [
		...problem(
			'wcsTypeIds',
			isBlank(wcsTypeIds) ? 'Enter “WCS type IDs”: without them the plugin also returns its demo classes.' : '',
		),
		...problem(
			'url',
			/admin-ajax/.test(textOf(url)) ? 'Enter the site’s base URL, not the admin-ajax.php endpoint.' : '',
		),
	],
	openlitfass: ({ priority }) =>
		problem(
			'priority',
			Number(priority) < 0
				? ''
				: 'Enter a negative “Priority”, so that your own sources win when both report an event.',
		),
	html: ({ itemSelector, extract }) => [
		...problem(
			'itemSelector',
			textOf(itemSelector).includes(',') ? 'Enter one selector: lists (“,”) are not supported.' : '',
		),
		...problem('extract', isBlank(Object.keys(objectOf(extract))) ? 'Add the values to read from each event.' : ''),
	],
	rss: ({ mapping }) =>
		problem(
			'mapping.start.path',
			objectOf(mapping).start?.path === 'pubdate'
				? 'Check a few entries against the website: pubDate is often the date of the post, not of the event.'
				: '',
		),
};

/* the extracted values a rule reads, each with the field that names it */
const valuesRead = ({ path, template }) => [
	...(path ? [['path', path]] : []),
	...[...textOf(template).matchAll(/\{([^}]+)\}/g)].flatMap(([, names]) =>
		names.split('|').map((name) => ['template', name.trim()]),
	),
];

/* rules of an html source that read a value the page does not extract */
function extractRefProblems({ type, extract, sectionSelector, mapping }) {
	if (type !== 'html' || !extract) return [];
	const names = [...Object.keys(objectOf(extract)), ...(sectionSelector ? ['section'] : [])];
	return Object.entries(objectOf(mapping)).flatMap(([target, rule]) =>
		valuesRead(objectOf(rule))
			.filter(([, name]) => !names.includes(name))
			.flatMap(([key, name]) =>
				problem(
					`mapping.${target}.${key}`,
					`Add “${name}” to “Values from the page”, or choose one of the values there.`,
				),
			),
	);
}

/** @returns {Problem[]} */
function mappingProblems(file) {
	if (!MAPPED_TYPES.includes(file.type)) return [];
	const { title, start, date, dateRange, price } = objectOf(file.mapping);
	const missing = [
		...(title ? [] : ['title']),
		...(start || date || dateRange ? [] : ['start (or date, or dateRange)']),
	];
	return [
		...problem('mapping', missing.length ? `Add a rule for ${missing.join(' and one for ')}.` : ''),
		...problem(
			'mapping.price.amountPath',
			price?.amountPath && (price.advancePath || price.doorPath)
				? 'Clear “Amount path”, or the advance and door paths: the amount is ignored next to them.'
				: '',
		),
		...extractRefProblems(file),
	];
}

/* categories and places a source refers to that the instance lacks */
function refProblems(file, known) {
	const mapping = objectOf(file.mapping);
	const refs = [
		...Object.entries(objectOf(file.categoryMap)).map(([from, value]) => ({ path: `categoryMap.${from}`, value })),
		...listOf(file.categoryRules).map((rule, i) => ({ path: `categoryRules[${i}].category`, value: rule?.category })),
		...listOf(file.categories).map((value) => ({ path: 'categories', value })),
		{ path: 'mapping.category.default', value: mapping.category?.default },
	].filter(({ value }) => value);
	const places = [
		{ path: 'place', value: file.place },
		{ path: 'mapping.placeRef.default', value: mapping.placeRef?.default },
	].filter(({ value }) => value);
	return missingRefs(refs, places, known.categories, known.places).map((cause) => ({
		path: cause.path,
		text: messageOf('source', cause, file),
	}));
}

/**
 * What is wrong with a source beyond its single fields.
 *
 * @param {Record<string, any>} file
 * @param {{ file_name?: string }} extras
 * @param {{ presets: { byName: Record<string, any>, loaded: boolean }, categories: Known, places: Known }} known
 * @returns {Problem[]}
 */
export function sourceRules(file, extras, known) {
	const ownProblems = () => [
		...problem('url', addressProblem(textOf(file.url), 'URL')),
		...requestProblems(file),
		...(Object.hasOwn(OF_TYPE, file.type) ? OF_TYPE[file.type](file) : []),
		...mappingProblems(file),
	];
	return [
		...problem(
			'file_name',
			/\.example$/i.test(fileStem(extras.file_name))
				? 'Choose a “File name” that does not end in “.example”: such files are not read.'
				: '',
		),
		...commonProblems(file),
		...(file.preset ? presetProblems(file, known.presets) : ownProblems()),
		...refProblems(file, known),
	];
}
