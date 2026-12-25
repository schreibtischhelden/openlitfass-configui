/* openLitfass config: brings an instance to the format the core expects.
   `schemaVersion` in instance.json names the core version whose format the
   whole instance follows, the theme included; without it an instance counts
   as 0.15.0. The core applies the same steps to an older instance in memory
   (internal/instance/migrate.go) and logs an error on every run; it writes
   nothing. The files are migrated here, one step per core version that changed
   the format. All steps newer than the instance run in order, so steps stay
   here for good.

   Pure functions on { path: text }; workspace.js applies the result. To add
   a step, append it to STEPS and a case to tests/migrations/cases.json. */

const INSTANCE = 'instance.json';
const THEME = 'site/css/theme.css';
const UNVERSIONED = '0.15.0';
/* the schema of the instances without a version (assets/schema/versions.js) */
const UNVERSIONED_SCHEMA = 'none';

/* 0.16.0: the state colours of the theme have English names */
const TOKENS_0_16 = {
	'--color-erfolg-100': '--color-success-100',
	'--color-erfolg-500': '--color-success-500',
	'--color-erfolg-text-on-500': '--color-success-text-on-500',
	'--color-warnung-100': '--color-warning-100',
	'--color-warnung-500': '--color-warning-500',
	'--color-warnung-text-on-500': '--color-warning-text-on-500',
	'--color-fehler-100': '--color-danger-100',
	'--color-fehler-500': '--color-danger-500',
	'--color-fehler-text-on-500': '--color-danger-text-on-500',
};

/* A step gets the instance as { config, theme }: the object of
   instance.json, to be changed in place, and the text of the theme (null if
   it is not loaded). It returns the changes as [{ path, text }]. */
const STEPS = [
	{
		version: '0.16.0',
		run: (instance) => {
			const changes = [];
			if (typeof instance.config.language !== 'string' || !instance.config.language.trim()) {
				instance.config.language = 'de';
				changes.push({
					path: INSTANCE,
					text: '“language” is set to “de”: without it the site was German until now, but the default is “en” from 0.16.0.',
				});
			}
			if (instance.theme !== null) {
				const renamed = renameTokens(instance.theme, TOKENS_0_16);
				instance.theme = renamed.text;
				renamed.names.forEach((name) => changes.push({ path: THEME, text: `${name} becomes ${TOKENS_0_16[name]}` }));
			}
			return changes;
		},
	},
];
const LATEST = STEPS[STEPS.length - 1].version;

/* renames whole custom property names; names: those that occurred */
function renameTokens(css, table) {
	const found = new Set();
	const text = css.replace(/[\w-]+/g, (word) => {
		if (!Object.hasOwn(table, word)) return word;
		found.add(word);
		return table[word];
	});
	return { text: text, names: Object.keys(table).filter((name) => found.has(name)) };
}

/* MAJOR.MINOR.PATCH as numbers, null if it is none */
function parseVersion(text) {
	const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text);
	return match ? match.slice(1).map(Number) : null;
}

/* < 0, 0 or > 0, as for Array.prototype.sort; both must be versions */
function compare(a, b) {
	const left = parseVersion(a);
	const right = parseVersion(b);
	return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

/* the format of an instance.json object:
   { version, state: 'current' | 'outdated' | 'newer' | 'invalid' } */
function status(config) {
	const value = config.schemaVersion;
	const version = value === undefined || value === null ? UNVERSIONED : value;
	if (typeof version !== 'string' || !parseVersion(version)) return { version: version, state: 'invalid' };
	if (compare(version, LATEST) > 0) return { version: version, state: 'newer' };
	return { version: version, state: STEPS.some((s) => compare(s.version, version) > 0) ? 'outdated' : 'current' };
}

/* What brings the instance to the latest format, or null if there is
   nothing to do: { from, to, steps: [{ version, changes }], config, theme,
   themeMissing }. files: { path: text }, config: instance.json, parsed. */
function plan(files, config) {
	const now = status(config);
	if (now.state !== 'outdated') return null;
	const theme = files[THEME] === undefined ? null : files[THEME];
	const instance = { config: JSON.parse(JSON.stringify(config)), theme: theme };
	const steps = STEPS.filter((s) => compare(s.version, now.version) > 0).map((s) => ({
		version: s.version,
		changes: s.run(instance),
	}));
	// first in the file, where readers look for it
	delete instance.config.schemaVersion;
	return {
		from: now.version,
		to: LATEST,
		steps: steps,
		config: Object.assign({ schemaVersion: LATEST }, instance.config),
		theme: instance.theme,
		themeMissing: theme === null,
	};
}

/* Names in the theme that no longer exist in the format the instance says
   it has, as { old: new }: the theme was added after the migration. */
function outdatedTokens(theme, version) {
	const names = {};
	if (compare(version, '0.16.0') >= 0)
		renameTokens(theme, TOKENS_0_16).names.forEach((name) => {
			names[name] = TOKENS_0_16[name];
		});
	return names;
}

const versions = STEPS.map((s) => s.version);

/* the id of the schema for a version of the format: the last step that is
   not newer; the format only changes with a step */
function schemaId(version) {
	return versions.filter((v) => compare(v, version) <= 0).pop() || UNVERSIONED_SCHEMA;
}

export { compare, LATEST, outdatedTokens, plan, schemaId, status, THEME, versions };
