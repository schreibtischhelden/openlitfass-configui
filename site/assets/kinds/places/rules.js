/* openLitfass config: places.json: what the form reports about a file.
   No DOM. */
import { isEmpty } from '../../objects.js';
import { RE } from '../../patterns.js';
import { ORIGIN_DETAILS } from './fields.js';

/* problems of one place's origin, as the core checks them */
function originProblems(pl) {
	const p = [];
	const today = new Date();
	const limit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	Object.keys(pl.origin || {}).forEach((key) => {
		const o = pl.origin[key] || {};
		const d = ORIGIN_DETAILS.find((x) => x.key === key);
		const what = d ? d.label : key;
		if (!d) p.push(`“${key}” cannot have a source.`);
		else if (isEmpty(pl[key])) p.push(`${what} has a source but no value.`);
		if (!(o.name || '').trim()) p.push(`${what}: the source needs a name.`);
		else if (o.name.length > 100) p.push(`${what}: the source name is longer than 100 characters.`);
		if (o.url && !/^https?:\/\/[^\s/?#]+/i.test(o.url))
			p.push(`${what}: the source link must start with http:// or https://.`);
		if (o.checked) {
			const [y, mo, day] = o.checked.split('-').map(Number);
			const dt = new Date(y, mo - 1, day);
			if (!RE.date.test(o.checked) || dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== day)
				p.push(`${what}: “checked” must be a date YYYY-MM-DD.`);
			else if (dt > limit) p.push(`${what}: “checked” lies in the future.`);
		}
	});
	return p;
}

export { originProblems };
