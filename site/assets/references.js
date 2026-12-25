/* openLitfass config: the names one file of an instance takes from another:
   categories, places and day lists. A reference is
   { path, where, value, set(obj, newValue) }, obj being the parsed file at
   path. files: { path: text }. Pure functions, no DOM. */
import { dayLists } from './daylists.js';
import { parseDay } from './days.js';
import { parsed, sortedPaths } from './instancefiles.js';

function categoryNames(files) {
	const cats = parsed(files, 'categories.json');
	return cats && Array.isArray(cats.categories) ? cats.categories.map((c) => c?.name).filter(Boolean) : null;
}

function placeKeys(files) {
	const places = parsed(files, 'places.json');
	if (!places || !Array.isArray(places.places)) return null;
	const keys = [];
	places.places.forEach((pl) => {
		if (pl?.id) keys.push(pl.id);
		(pl?.refs || []).forEach((r) => keys.push(r));
	});
	return keys;
}

function dayListNames(files) {
	const obj = parsed(files, 'holidays.json');
	return obj ? Object.keys(dayLists(obj)) : null;
}

/* the references found(path, obj) reports in each file, or only in the one
   named */
function collect(files, only, found) {
	const refs = [];
	sortedPaths(files).forEach((path) => {
		if (only && path !== only) return;
		const obj = parsed(files, path);
		if (obj) refs.push(...found(path, obj));
	});
	return refs;
}

const ref = (path, where, value, set) => ({ path: path, where: where, value: value, set: set });

/* the category map, rules, allowed categories and mapping default of a
   source */
function sourceCategories(path, obj) {
	const refs = Object.keys(obj.categoryMap || {}).map((from) =>
		ref(path, `category map “${from}”`, obj.categoryMap[from], (o, v) => {
			o.categoryMap[from] = v;
		}),
	);
	(Array.isArray(obj.categoryRules) ? obj.categoryRules : []).forEach((r, i) => {
		if (r && typeof r.category === 'string')
			refs.push(
				ref(path, `category rule “${r.regex}”`, r.category, (o, v) => {
					o.categoryRules[i].category = v;
				}),
			);
	});
	(Array.isArray(obj.categories) ? obj.categories : []).forEach((name, i) =>
		refs.push(
			ref(path, 'allowed categories', name, (o, v) => {
				o.categories[i] = v;
			}),
		),
	);
	const rule = obj.mapping?.category;
	if (rule && typeof rule.default === 'string')
		refs.push(
			ref(path, 'mapping default', rule.default, (o, v) => {
				o.mapping.category.default = v;
			}),
		);
	return refs;
}

function fileCategories(path, obj) {
	if (path.indexOf('sources/') === 0) return sourceCategories(path, obj);
	if (path.indexOf('inbox/') !== 0 || typeof obj.category !== 'string') return [];
	return [
		ref(path, 'category', obj.category, (o, v) => {
			o.category = v;
		}),
	];
}

function filePlaces(path, obj) {
	const refs = [];
	const isSource = path.indexOf('sources/') === 0;
	if ((isSource || path.indexOf('inbox/') === 0) && typeof obj.place === 'string' && obj.place) {
		refs.push(
			ref(path, 'place', obj.place, (o, v) => {
				o.place = v;
			}),
		);
	}
	const rule = obj.mapping?.placeRef;
	if (isSource && rule && typeof rule.default === 'string') {
		refs.push(
			ref(path, 'placeRef default', rule.default, (o, v) => {
				o.mapping.placeRef.default = v;
			}),
		);
	}
	return refs;
}

/* every entry of an inbox file's dates/except that names a day list */
function fileDayLists(path, obj) {
	const repeat = obj.repeat;
	if (path.indexOf('inbox/') !== 0 || !repeat || typeof repeat !== 'object') return [];
	const refs = [];
	['dates', 'except'].forEach((key) => {
		(Array.isArray(repeat[key]) ? repeat[key] : []).forEach((entry, i) => {
			if (typeof entry !== 'string' || parseDay(entry)) return;
			const where = key === 'dates' ? 'additional dates' : 'except';
			refs.push(
				ref(path, where, entry.trim(), (o, v) => {
					o.repeat[key][i] = v;
				}),
			);
		});
	});
	return refs;
}

/* the day list places.json names for the public holidays */
function placesDayList(path, obj) {
	if (path !== 'places.json' || typeof obj.publicHolidays !== 'string' || !obj.publicHolidays) return [];
	return [
		ref(path, 'public holidays', obj.publicHolidays, (o, v) => {
			o.publicHolidays = v;
		}),
	];
}

const categoryRefs = (files, only) => collect(files, only, fileCategories);
const placeRefs = (files, only) => collect(files, only, filePlaces);
const dayListRefs = (files, only) =>
	collect(files, only, (path, obj) => [...fileDayLists(path, obj), ...placesDayList(path, obj)]);

export { categoryNames, categoryRefs, dayListNames, dayListRefs, placeKeys, placeRefs };
