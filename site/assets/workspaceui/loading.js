/* openLitfass config: the start page: loading an instance from files or
   from a repository. `ws` is the state setUpWorkspace (panel.js) builds. */
import { forgetBinding, PAGES_PAGE } from '../drafts.js';
import * as REPO from '../repo.js';
import { checkPagesAtLoad } from '../sitepages/check.js';
import * as WS from '../workspace.js';
import { loadReportText } from './loadreport.js';

const REPO_KEY = 'ol-config-repo';

/* the pages forget which file of the instance they edited */
function forgetBindings(ws) {
	ws.kindPages.concat([PAGES_PAGE]).forEach(forgetBinding);
}

function confirmReplace() {
	return (
		!WS.active() ||
		window.confirm(`Replace the loaded instance “${WS.instanceName()}”? Changes that you have not downloaded are lost.`)
	);
}

async function importAndReport(ws, entries, replace, origin) {
	try {
		const report = await WS.importEntries(entries, replace, origin);
		if (replace) forgetBindings(ws);
		if (report.added.length || report.replaced.length) await checkPagesAtLoad().catch(() => {});
		ws.status.textContent = loadReportText(report, origin);
	} catch (e) {
		ws.status.textContent = e.message;
	}
	ws.render();
}

/* files, a folder or a ZIP; a folder and a ZIP replace the instance */
async function load(ws, entries, wholeInstance) {
	if (!entries.length) return;
	const zip = entries.some((e) => /\.zip$/i.test(e.path));
	const replace = wholeInstance || zip;
	if (replace && !confirmReplace()) return;
	ws.status.textContent = 'Reading…';
	await importAndReport(ws, entries, replace);
}

/* the repository loaded last, as the form shows it again */
function lastRepo() {
	const origin = WS.origin();
	if (origin) return origin;
	try {
		return JSON.parse(localStorage.getItem(REPO_KEY) || 'null');
	} catch {
		return null;
	}
}

async function loadRepo(ws, presetId, address, branch) {
	if (!confirmReplace()) return;
	ws.status.textContent = 'Loading from the repository…';
	let result;
	try {
		result = await REPO.load(presetId, address, branch);
	} catch (e) {
		ws.status.textContent = e.message;
		return;
	}
	try {
		localStorage.setItem(
			REPO_KEY,
			JSON.stringify({ preset: result.origin.preset, url: address, ref: result.origin.ref }),
		);
	} catch {}
	ws.repo.form.hidden = true;
	await importAndReport(ws, result.entries, true, result.origin);
}

export { forgetBindings, lastRepo, load, loadRepo };
