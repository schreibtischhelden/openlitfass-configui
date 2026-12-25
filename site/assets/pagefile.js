/* openLitfass config: the file a page edits: its text, that of an imported
   file, the file a page starts with. No DOM. */
import * as CORE from './corecheck.js';

/* the text of a file as written by the config UI */
function fileText(obj) {
	return `${JSON.stringify(obj, null, 2)}\n`;
}

/**
 * Reads the text of an imported file.
 *
 * @param {string} text
 * @returns {{ obj?: Record<string, any>, error?: string }} the object, or why there is none (to follow the file name)
 */
function parseObject(text) {
	let obj;
	try {
		obj = JSON.parse(String(text).replace(/^\uFEFF/, ''));
	} catch (e) {
		return { error: `is not valid JSON: ${e.message}` };
	}
	if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: 'does not contain a JSON object.' };
	return { obj: obj };
}

/* a field the core does not know or cannot read, as a line of the problem
   list */
function fieldSentence(kind, text) {
	const capital = text.charAt(0).toUpperCase() + text.slice(1);
	return `${capital}. ${CORE.effectSentence(kind)} Correct it in the file and load the file again.`;
}

/**
 * The file of the loaded instance a page opens when it starts, null for
 * none. A page of a folder opens the requested file or, without a request,
 * the one it edited last; a request for a new one opens none. A page of a
 * single file opens it.
 *
 * @param {{ folder?: string, file?: any }} spec
 * @param {{ active: boolean, requested: string | null, stored: string | null, fresh?: boolean,
 *   has: (path: string) => boolean }} now
 * @returns {string | null}
 */
function startFile(spec, now) {
	if (!now.active) return null;
	if (spec.folder) {
		if (now.fresh) return null;
		const wanted = [now.requested, now.requested === null ? now.stored : null];
		return wanted.find((p) => p && p.indexOf(spec.folder) === 0 && now.has(p)) || null;
	}
	return now.has(spec.file) ? spec.file : null;
}

/* what is wrong with the name of a file in a folder of the instance,
   given without ".json" */
function fileNameProblems(stem) {
	if (!stem) return ['Give the file a name.'];
	if (!/^[A-Za-z0-9_.-]+$/.test(stem)) return ['The file name should only contain letters, digits, “-”, “_” and “.”.'];
	return [];
}

export { fieldSentence, fileNameProblems, fileText, parseObject, startFile };
