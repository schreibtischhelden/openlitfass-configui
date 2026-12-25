/* openLitfass config: the start page: load, check and download the
   instance. */
import { loadPresets } from '../corepresets.js';
import { el } from '../elements.js';
import * as WS from '../workspace.js';
import { droppedEntries } from './dropped.js';
import { load } from './loading.js';
import { render } from './overview.js';
import { repoForm } from './repoform.js';

/* a folder replaces the loaded instance, single files are added to it */
function listenToInputs(ws) {
	ws.folderInput.addEventListener('change', () => {
		const entries = Array.prototype.map.call(ws.folderInput.files, (file) => ({
			path: file.webkitRelativePath || file.name,
			file: file,
		}));
		ws.folderInput.value = '';
		load(ws, entries, true);
	});
	ws.filesInput.addEventListener('change', () => {
		const entries = Array.prototype.map.call(ws.filesInput.files, (file) => ({ path: file.name, file: file }));
		ws.filesInput.value = '';
		load(ws, entries, false);
	});
}

function listenToDrops(ws, box) {
	box.addEventListener('dragover', (event) => {
		event.preventDefault();
		box.classList.add('cfg-drop');
	});
	box.addEventListener('dragleave', () => box.classList.remove('cfg-drop'));
	box.addEventListener('drop', (event) => {
		event.preventDefault();
		box.classList.remove('cfg-drop');
		droppedEntries(event.dataTransfer).then((dropped) => load(ws, dropped.entries, dropped.folder));
	});
}

/* the sources that name a preset are checked once the presets are there */
function checkWithPresets(ws) {
	loadPresets().then((list) => {
		if (!list.length) return;
		ws.corePresets = {};
		list.forEach((preset) => {
			ws.corePresets[preset.name] = preset;
		});
		if (WS.active()) ws.render();
	});
}

function setUpWorkspace(box, kindPages) {
	const folderInput = el('input', { type: 'file', multiple: '', hidden: '' });
	folderInput.webkitdirectory = true;
	const ws = {
		kindPages: kindPages,
		status: el('p', { class: 'cfg-status', role: 'status' }),
		content: el('div'),
		folderInput: folderInput,
		filesInput: el('input', {
			type: 'file',
			multiple: '',
			accept: '.json,.zip,.css,application/json,application/zip,text/css',
			hidden: '',
		}),
		/* the file just removed here, with the way back */
		notice: null,
		/* the presets of the core by name; null until they are loaded */
		corePresets: null,
		repo: null,
		render: () => render(ws),
	};
	ws.repo = repoForm(ws);
	ws.box = box;
	box.classList.add('cfg-workspace');
	listenToInputs(ws);
	listenToDrops(ws, box);
	// the status comes first, so that what just happened is seen at the top
	box.append(ws.status, ws.content, folderInput, ws.filesInput);
	ws.render();
	checkWithPresets(ws);
}

export { setUpWorkspace };
