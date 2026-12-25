/* openLitfass config: the start page: the files of the loaded instance. */
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { editLink } from './editlinks.js';

function fileRow(ws, path) {
	const link = editLink(path);
	const remove = () => {
		if (!window.confirm(`Remove ${path} from the loaded instance?`)) return;
		WS.remove(path);
		ws.status.textContent = `${path} was removed from the loaded instance.`;
		ws.render();
	};
	const removeButton = button('Remove', remove, 'cfg-link cfg-danger');
	removeButton.setAttribute('aria-label', `Remove ${path}`);
	removeButton.dataset.cfgAction = `remove:${path}`;
	return el('tr', {}, [
		el('td', {}, [link ? el('a', { href: link, text: path }) : el('code', { text: path })]),
		el('td', { class: 'cfg-row-actions' }, [removeButton]),
	]);
}

function fileTable(ws, paths) {
	return el('table', { class: 'cfg-files' }, [
		el('caption', { text: 'Files' }),
		el(
			'tbody',
			{},
			paths.map((path) => fileRow(ws, path)),
		),
	]);
}

export { fileTable };
