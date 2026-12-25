/* openLitfass config: instance.json: what the form reports about a file.
   No DOM. */
import * as MIGRATIONS from '../../migrations.js';

function timeZones() {
	try {
		return Intl.supportedValuesOf('timeZone');
	} catch {
		return [];
	}
}

/* schemaVersion has no input: a new file gets the current format, a loaded
   one keeps what it says, because only the migration on the start page
   changes the rest of the instance to match. */
function schemaProblems(obj) {
	const now = MIGRATIONS.status(obj);
	if (now.state === 'invalid') return [`schemaVersion must be a version such as “${MIGRATIONS.LATEST}”.`];
	if (now.state === 'outdated')
		return [
			'This file has the format of openLitfass ' +
				now.version +
				'; version ' +
				MIGRATIONS.LATEST +
				' and later do not start with it. Load the whole instance on the start page to migrate it.',
		];
	return [];
}

export { schemaProblems, timeZones };
