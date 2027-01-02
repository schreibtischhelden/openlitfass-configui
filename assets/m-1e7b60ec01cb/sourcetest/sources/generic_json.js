/* sources/generic_json.go: the items of a JSON response. */
import { parseJSONKeepNumbers } from '../mapping/jsonutil.js';
import { getPath } from '../mapping/path.js';
import { SourceError } from './source.js';

function jsonItems(body, cfg) {
	let root;
	try {
		root = parseJSONKeepNumbers(body);
	} catch (e) {
		throw new SourceError(`parse json: ${e.message}`);
	}
	let items = root;
	if (cfg.itemsPath) {
		items = getPath(root, cfg.itemsPath);
		if (items === undefined) throw new SourceError(`itemsPath “${cfg.itemsPath}” not found in the sample.`);
	}
	if (!Array.isArray(items)) throw new SourceError(`itemsPath “${cfg.itemsPath || ''}” does not point to an array.`);
	return items;
}

export { jsonItems };
