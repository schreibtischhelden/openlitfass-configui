/* openLitfass config: the start page: loading an instance from files or
   from a repository. `ws` is the state setUpWorkspace (panel.js) builds. */
import { forgetBinding, PAGES_PAGE } from '../drafts.js';
import { LATEST } from '../migrations.js';
import * as REPO from '../repo.js';
import { checkPagesAtLoad } from '../sitepages/check.js';
import * as WS from '../workspace.js';
import { askFormat } from './formatdialog.js';
import { loadReportText, updatedText } from './loadreport.js';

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

/* what the user chose is part of the report; returns whether files were
   loaded */
async function importAndReport(ws, entries, replace, origin) {
	let loaded = false;
	let asked = false;
	const choose = (plan) => {
		asked = true;
		return askFormat(plan);
	};
	try {
		const report = await WS.importEntries(entries, replace, origin, choose);
		if (report.cancelled) {
			ws.status.textContent = 'Cancelled, nothing was loaded.';
			return false;
		}
		loaded = report.added.length > 0 || report.replaced.length > 0;
		if (replace) forgetBindings(ws);
		if (loaded) await checkPagesAtLoad().catch(() => {});
		const text = loadReportText(report, origin);
		ws.status.textContent = report.updated ? `${text} ${updatedText(LATEST, report.updated)}` : text;
	} catch (e) {
		ws.status.textContent = e.message;
	}
	ws.render();
	// the button that opened the dialog may be gone
	if (asked && document.activeElement === document.body) ws.content.querySelector('h2')?.focus();
	return loaded;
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
	if (await importAndReport(ws, result.entries, true, result.origin)) ws.repo.form.hidden = true;
}

export { forgetBindings, lastRepo, load, loadRepo };
