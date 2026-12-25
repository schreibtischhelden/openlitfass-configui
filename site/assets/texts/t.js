/* The texts of the forms: t('categories.fallback.label'). The key stands
   for a text that is missing. Placeholders are written {name}; a numeric
   "count" chooses between key.one and key.other, as in the core
   (web/js/i18n.js). The result is plain text: escape it before it goes into
   HTML. */
import { categories } from './en/categories.js';
import { compose } from './en/compose.js';
import { form } from './en/form.js';
import { holidays } from './en/holidays.js';
import { inbox } from './en/inbox.js';
import { instance } from './en/instance.js';
import { legal } from './en/legal.js';
import { places } from './en/places.js';
import { problems } from './en/problems.js';
import { source } from './en/source.js';
import { theme } from './en/theme.js';

/** @typedef {Record<string, string>} Texts */

/** @type {Texts} */
export const texts = {
	...form,
	...categories,
	...compose,
	...holidays,
	...inbox,
	...instance,
	...legal,
	...places,
	...problems,
	...source,
	...theme,
};

/**
 * @param {string} locale For the plural rules.
 * @param {Texts} table
 * @returns {(key: string, params?: Record<string, string | number>) => string}
 */
export function createTranslator(locale, table) {
	const plurals = new Intl.PluralRules(locale);
	return (key, params = {}) => {
		const plural = typeof params.count === 'number' ? `${key}.${plurals.select(params.count)}` : key;
		const text = table[plural] ?? table[`${key}.other`] ?? table[key] ?? key;
		return text.replace(/\{(\w+)\}/g, (placeholder, name) => String(params[name] ?? placeholder));
	};
}

export const t = createTranslator('en-GB', texts);

/**
 * The key of a text of a field or section: its own one or, if there is none,
 * the one it shares with others; '' if there is neither, e.g. no hint.
 *
 * @param {string[]} textKeys Of the resolved field or section.
 * @param {string} part 'label', 'hint', 'example', 'title', 'intro', …
 * @param {Texts} [table]
 */
export function textKey(textKeys, part, table = texts) {
	return textKeys.map((key) => `${key}.${part}`).find((key) => Object.hasOwn(table, key)) ?? '';
}
