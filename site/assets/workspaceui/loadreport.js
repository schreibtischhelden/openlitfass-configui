/* openLitfass config: the start page: what it tells about files that were
   loaded. No DOM. */

/**
 * @param {{ added: string[], replaced: string[], invalid: string[], ignored: string[] }} report
 *   what became of the files, as workspace.js reports it
 * @param {{ label: string }} [origin] the repository they came from
 * @returns {string}
 */
function loadReportText(report, origin) {
	const parts = [];
	const added = report.added.length;
	if (added) parts.push(`${added}${added === 1 ? ' file' : ' files'} loaded${origin ? ` from ${origin.label}` : ''}`);
	if (report.replaced.length) parts.push(`${report.replaced.length} replaced`);
	if (report.invalid.length) parts.push(`not valid JSON: ${report.invalid.join(', ')}`);
	if (report.ignored.length) parts.push(`ignored (not a configuration file): ${report.ignored.join(', ')}`);
	const text =
		parts.join('; ') ||
		'No configuration files found. Pick the instance folder, the one with instance.json, sources/ and inbox/.';
	return `${text}.`;
}

/* what the update of the format did; `changed`: the paths */
const updatedText = (to, changed) =>
	`Updated to ${to}. Changed: ${changed.join(', ')}. Download the ZIP and put the files into your instance.`;

/* the texts of a migration step's changes, by the file they change */
function changesByPath(changes) {
	const byPath = {};
	changes.forEach((c) => {
		byPath[c.path] ||= [];
		byPath[c.path].push(c.text);
	});
	return byPath;
}

export { changesByPath, loadReportText, updatedText };
