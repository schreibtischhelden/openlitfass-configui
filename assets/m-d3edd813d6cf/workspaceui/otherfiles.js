/* openLitfass config: the loaded files without a page that could remove them,
   on the overview. Which those are is pagelessFiles of instancefiles.js. */
import { button, el } from '../elements.js';
import { pagelessFiles } from '../instancefiles.js';
import { focusAction, noticeNode } from '../notice.js';
import * as WS from '../workspace.js';

function show(ws, text, notice, focus) {
	ws.notice = notice;
	ws.status.textContent = text;
	ws.render();
	focusAction(ws.content, focus);
}

function removeFile(ws, path) {
	const undo = WS.removeWithUndo([path]);
	const text = `Removed ${path} from the instance.`;
	const notice = {
		text,
		// an undo must not put the file into an instance loaded afterwards
		loadedAt: WS.loadedAt(),
		undo: () => {
			if (undo().length) show(ws, `${path} exists again in the instance; nothing was undone.`, null, 'download');
			else show(ws, `${path} is back in the instance.`, null, `remove:${path}`);
		},
	};
	show(ws, text, notice, 'undo');
}

function removeButton(ws, path) {
	const node = button(`Remove “${path}”`, () => removeFile(ws, path), 'cfg-link cfg-danger');
	node.dataset.cfgAction = `remove:${path}`;
	return node;
}

/* what was just removed, and the files; nothing without either */
function otherFileNodes(ws) {
	const nodes = [];
	if (ws.notice && ws.notice.loadedAt === WS.loadedAt()) nodes.push(noticeNode(ws.notice));
	const paths = pagelessFiles(WS.files(), WS.isOlder());
	if (!paths.length) return nodes;
	nodes.push(
		el('h3', { text: 'Other files' }),
		el('p', { class: 'cfg-muted', text: 'No other page removes these files.' }),
		el(
			'ul',
			{ class: 'cfg-other-files' },
			paths.map((path) => el('li', {}, [el('code', { text: path }), removeButton(ws, path)])),
		),
	);
	return nodes;
}

export { otherFileNodes };
