/* openLitfass config: sources/<name>.json: what the form reports about a
   file. */
import { refProblems } from '../../instancerefs.js';

/* authEnv names a variable, never holds the credentials (core: config.ValidateAuthEnv) */
function authEnvProblems(obj) {
	const name = obj.authEnv;
	if (!name) return [];
	if (/^(basic|bearer):/i.test(name) || /[:\s]/.test(name)) {
		return [
			'Credentials variable: this looks like a password or token. Remove it now and enter only the name of the environment variable (e.g. OL_AUTH_VERANSTALTER); source files are public.',
		];
	}
	const p = [];
	if (!/^OL_AUTH_[A-Z0-9_]+$/.test(name))
		p.push(
			'Credentials variable: the name must start with OL_AUTH_ followed by A–Z, 0–9 or _, e.g. OL_AUTH_VERANSTALTER.',
		);
	if (!obj.preset && !/^https:\/\/[^/?#]/i.test(obj.url || ''))
		p.push('Credentials variable: credentials are only sent over https; the URL must start with https://.');
	if (!obj.permission) p.push('Credentials variable is set: record in Permission who granted access and when.');
	return p;
}

/* categories and places a source refers to that the instance lacks */
function sourceRefProblems(obj) {
	const catRefs = [];
	Object.keys(obj.categoryMap || {}).forEach((from) =>
		catRefs.push({ where: `Category map “${from}”`, value: obj.categoryMap[from] }),
	);
	(obj.categoryRules || []).forEach((r) => {
		if (r?.category) catRefs.push({ where: `Category rule “${r.regex}”`, value: r.category });
	});
	(obj.categories || []).forEach((name) => catRefs.push({ where: 'Allowed categories', value: name }));
	const mapping = obj.mapping || {};
	if (mapping.category?.default)
		catRefs.push({ where: 'Field mapping, category default', value: mapping.category.default });
	const placeRefs = [];
	if (obj.place) placeRefs.push({ where: 'Place', value: obj.place });
	if (mapping.placeRef?.default)
		placeRefs.push({ where: 'Field mapping, placeRef default', value: mapping.placeRef.default });
	return refProblems(catRefs, placeRefs);
}

export { authEnvProblems, sourceRefProblems };
