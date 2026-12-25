/* openLitfass config: the start page: load, check and download the
   instance. */
import { loadPresets } from '../corepresets.js';
import { downloadZip } from '../downloads.js';
import { BOUND_PREFIX, PAGES_PAGE } from '../drafts.js';
import { button, el } from '../elements.js';
import * as REPO from '../repo.js';
import { checkPagesAtLoad, pageCheckText, pagesCheck } from '../sitepages/check.js';
import * as WS from '../workspace.js';
import { droppedEntries } from './dropped.js';
import { editLink } from './editlinks.js';

const REPO_KEY = 'ol-config-repo';

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
function setUpWorkspace(box, kindPages) {
	box.classList.add('cfg-workspace');
	const status = el('p', { class: 'cfg-status', role: 'status' });
	const folderInput = el('input', { type: 'file', multiple: '', hidden: '' });
	folderInput.webkitdirectory = true;
	const filesInput = el('input', {
		type: 'file',
		multiple: '',
		accept: '.json,.zip,.css,application/json,application/zip,text/css',
		hidden: '',
	});
	const content = el('div');
	/* the presets of the core by name; null until they are loaded */
	let corePresets = null;

	function forgetBindings() {
		kindPages
			.concat([PAGES_PAGE])
			.forEach((name) => {
				try {
					localStorage.removeItem(BOUND_PREFIX + name);
				} catch {}
			});
	}

	function confirmReplace() {
		return (
			!WS.active() ||
			window.confirm(
				`Replace the loaded instance “${WS.instanceName()}”? Changes that you have not downloaded are lost.`,
			)
		);
	}

	async function load(entries, wholeInstance) {
		if (!entries.length) return;
		const zip = entries.some((e) => /\.zip$/i.test(e.path));
		const replace = wholeInstance || zip;
		if (replace && !confirmReplace()) return;
		status.textContent = 'Reading…';
		await importAndReport(entries, replace);
	}

	async function loadRepo(presetId, address, branch) {
		if (!confirmReplace()) return;
		status.textContent = 'Loading from the repository…';
		let result;
		try {
			result = await REPO.load(presetId, address, branch);
		} catch (e) {
			status.textContent = e.message;
			return;
		}
		try {
			localStorage.setItem(
				REPO_KEY,
				JSON.stringify({ preset: result.origin.preset, url: address, ref: result.origin.ref }),
			);
		} catch {}
		repoForm.hidden = true;
		await importAndReport(result.entries, true, result.origin);
	}

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	async function importAndReport(entries, replace, origin) {
		try {
			const report = await WS.importEntries(entries, replace, origin);
			if (replace) forgetBindings();
			if (report.added.length || report.replaced.length) await checkPagesAtLoad().catch(() => {});
			const parts = [];
			if (report.added.length)
				parts.push(
					report.added.length +
						(report.added.length === 1 ? ' file' : ' files') +
						' loaded' +
						(origin ? ` from ${origin.label}` : ''),
				);
			if (report.replaced.length) parts.push(`${report.replaced.length} replaced`);
			if (report.invalid.length) parts.push(`not valid JSON: ${report.invalid.join(', ')}`);
			if (report.ignored.length) parts.push(`ignored (not a configuration file): ${report.ignored.join(', ')}`);
			status.textContent =
				(parts.join('; ') ||
					'No configuration files found. Pick the instance folder, the one with instance.json, sources/ and inbox/.') +
				'.';
		} catch (e) {
			status.textContent = e.message;
		}
		render();
	}

	const repoHost = el(
		'select',
		{ id: 'cfg-repo-host' },
		REPO.presets().map((p) => el('option', { value: p.id, text: p.label })),
	);
	const repoAddress = el('input', {
		id: 'cfg-repo-address',
		type: 'text',
		inputmode: 'url',
		autocomplete: 'off',
		spellcheck: 'false',
		required: '',
	});
	const repoBranch = el('input', {
		id: 'cfg-repo-branch',
		type: 'text',
		autocomplete: 'off',
		spellcheck: 'false',
		placeholder: 'the default branch',
	});
	const repoTarget = el('p', { class: 'cfg-hint cfg-repo-target', 'aria-live': 'polite' });
	const repoForm = el('form', { class: 'cfg-repo', hidden: '', novalidate: '' }, [
		el('label', { for: 'cfg-repo-host', text: 'Hosting' }),
		repoHost,
		el('label', { for: 'cfg-repo-address', text: 'Repository' }),
		repoAddress,
		el('p', {
			class: 'cfg-hint',
			text: 'A public repository, its address as copied from the browser. It may name a branch and the folder of the instance (…/tree/main/instance). The page reads instance.json, categories.json, places.json, holidays.json, sources/ and inbox/ straight from the server; the server has to allow that (CORS).',
		}),
		el('label', { for: 'cfg-repo-branch', text: 'Branch' }),
		repoBranch,
		el('p', { class: 'cfg-hint', text: 'Filled in from the address; change it to read another branch or tag.' }),
		repoTarget,
		el('p', { class: 'cfg-actions' }, [
			el('button', { type: 'submit', class: 'cfg-button cfg-primary', text: 'Load' }),
			button('Cancel', () => {
				repoForm.hidden = true;
			}),
		]),
	]);
	const placeholders = {
		github: 'https://github.com/owner/repository or owner/repository',
		codeberg: 'https://codeberg.org/owner/repository or owner/repository',
		gitlab: 'https://gitlab.com/group/project',
		forgejo: 'https://git.example.org/owner/repository',
	};
	const showPlaceholder = () => repoAddress.setAttribute('placeholder', placeholders[repoHost.value] || '');

	/* the address decides the branch field; the branch field only the
	   note. Only an address with more than a branch after tree/ costs a
	   request (the branch lookup); a newer run makes older ones moot. */
	let analysis = 0;
	let addressTimer = null;
	async function showTarget(fromAddress) {
		const run = ++analysis;
		if (!repoAddress.value.trim()) {
			repoTarget.textContent = '';
			if (fromAddress) repoBranch.value = '';
			return;
		}
		repoTarget.textContent = 'Checking the address…';
		try {
			const target = await REPO.analyse(repoHost.value, repoAddress.value, fromAddress ? '' : repoBranch.value);
			if (run !== analysis) return;
			if (fromAddress) repoBranch.value = target.repo.ref;
			repoTarget.textContent =
				'Reads ' +
				REPO.describe(target) +
				'.' +
				(target.guessed ? ' No branch or tag of that name was found; check the branch.' : '');
		} catch (e) {
			if (run === analysis) repoTarget.textContent = e.message;
		}
	}
	repoHost.addEventListener('change', () => {
		showPlaceholder();
		showTarget(true);
	});
	repoAddress.addEventListener('input', () => {
		const match = REPO.presets().find((p) => p.server && repoAddress.value.trim().indexOf(`${p.server}/`) === 0);
		if (match && repoHost.value !== match.id) {
			repoHost.value = match.id;
			showPlaceholder();
		}
		clearTimeout(addressTimer);
		addressTimer = setTimeout(() => showTarget(true), 600);
	});
	repoBranch.addEventListener('input', () => {
		clearTimeout(addressTimer);
		addressTimer = setTimeout(() => showTarget(false), 600);
	});
	repoForm.addEventListener('submit', (event) => {
		event.preventDefault();
		clearTimeout(addressTimer);
		loadRepo(repoHost.value, repoAddress.value, repoBranch.value);
	});
	function openRepoForm() {
		let last = WS.origin();
		if (!last) {
			try {
				last = JSON.parse(localStorage.getItem(REPO_KEY) || 'null');
			} catch {}
		}
		if (last && REPO.preset(last.preset) && !repoAddress.value) {
			repoHost.value = last.preset;
			repoAddress.value = last.url;
			repoBranch.value = last.ref || '';
			showTarget(false);
		}
		showPlaceholder();
		repoForm.hidden = false;
		repoAddress.focus();
	}

	folderInput.addEventListener('change', () => {
		const entries = Array.prototype.map.call(folderInput.files, (file) => ({
			path: file.webkitRelativePath || file.name,
			file: file,
		}));
		folderInput.value = '';
		load(entries, true);
	});
	filesInput.addEventListener('change', () => {
		const entries = Array.prototype.map.call(filesInput.files, (file) => ({ path: file.name, file: file }));
		filesInput.value = '';
		load(entries, false);
	});
	box.addEventListener('dragover', (event) => {
		event.preventDefault();
		box.classList.add('cfg-drop');
	});
	box.addEventListener('dragleave', () => box.classList.remove('cfg-drop'));
	box.addEventListener('drop', (event) => {
		event.preventDefault();
		box.classList.remove('cfg-drop');
		droppedEntries(event.dataTransfer).then((dropped) => load(dropped.entries, dropped.folder));
	});

	/* what a migration changes, shown before the button that carries it out */
	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	function migrationPanel(plan) {
		const panel = el('section', { class: 'cfg-migration', 'aria-labelledby': 'cfg-migration-head' }, [
			el('h3', { id: 'cfg-migration-head', text: `Migrate this instance to openLitfass ${plan.to}` }),
			el('p', {
				text:
					'It has the format of version ' +
					plan.from +
					'. openLitfass ' +
					plan.to +
					' and later do not start with it until it is migrated. These changes are made in this browser only:',
			}),
		]);
		plan.steps.forEach((step) => {
			if (plan.steps.length > 1) panel.appendChild(el('h4', { text: `Version ${step.version}` }));
			const byPath = {};
			step.changes.forEach((c) => {
				byPath[c.path] ||= [];
				byPath[c.path].push(c.text);
			});
			Object.keys(byPath).forEach((path) => {
				panel.appendChild(el('p', {}, [el('code', { text: path })]));
				panel.appendChild(
					el(
						'ul',
						{},
						byPath[path].map((text) => el('li', { text: text })),
					),
				);
			});
		});
		panel.appendChild(
			el('p', {}, [
				'Finally, ',
				el('code', { text: 'schemaVersion' }),
				' in ',
				el('code', { text: 'instance.json' }),
				` is set to “${plan.to}”.`,
			]),
		);
		const notes = [
			el('li', {
				text:
					'The migrated instance needs openLitfass ' +
					plan.to +
					' or newer. Update the image before you put the files into the instance; older versions do not work with them.',
			}),
		];
		if (plan.themeMissing)
			notes.push(
				el('li', {
					text:
						WS.THEME +
						' is not loaded. If your instance has this file, load it first (the instance folder or the file itself); otherwise its colours are not migrated.',
				}),
			);
		panel.appendChild(el('ul', { class: 'cfg-warnings' }, notes));
		panel.appendChild(
			el('p', { class: 'cfg-actions' }, [
				button(
					`Migrate to ${plan.to}`,
					() => {
						try {
							const changed = WS.migrate();
							status.textContent =
								'Migrated to ' +
								plan.to +
								'. Changed: ' +
								changed.join(', ') +
								'. Download the ZIP and put the files into your instance.';
						} catch (e) {
							status.textContent = e.message;
						}
						render();
						// the button is gone: go on with the next step
						const next = content.querySelector('[data-cfg-download]');
						if (next) next.focus();
					},
					'cfg-button cfg-primary',
				),
			]),
		);
		return panel;
	}

	// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split in #113
	function render() {
		content.textContent = '';
		const actions = el('p', { class: 'cfg-actions' }, [
			button('Load the instance folder…', () => folderInput.click(), `cfg-button${WS.active() ? '' : ' cfg-primary'}`),
			button('Load files or a ZIP…', () => filesInput.click()),
			button('Load from a git repository…', openRepoForm),
			el('span', { class: 'cfg-muted', text: 'or drop them here.' }),
		]);
		content.appendChild(actions);
		content.appendChild(repoForm);
		if (!WS.active()) return;

		const paths = WS.paths();
		const origin = WS.origin();
		const head = el(
			'p',
			{ class: 'cfg-workspace-head' },
			[
				el('strong', { text: `Loaded: “${WS.instanceName()}”` }),
				` – ${paths.length}${paths.length === 1 ? ' file' : ' files'}`,
			].concat(origin ? [', from ', el('a', { href: origin.url, rel: 'noopener', text: origin.label }), '. '] : ['. ']),
		);
		content.appendChild(head);
		const migration = WS.migration();
		if (migration) content.appendChild(migrationPanel(migration));
		const download = button(
			'Download all (ZIP)',
			() => downloadZip(status),
			`cfg-button${migration ? '' : ' cfg-primary'}`,
		);
		download.setAttribute('data-cfg-download', '');
		content.appendChild(
			el('p', { class: 'cfg-actions' }, [
				download,
				origin ? button('Load again from the repository', () => loadRepo(origin.preset, origin.url, origin.ref)) : '',
				button('Unload', () => {
					if (
						!window.confirm(
							'Remove the loaded instance from this browser? Changes that you have not downloaded are lost. Your files on disk are not touched.',
						)
					)
						return;
					WS.clear();
					forgetBindings();
					status.textContent = 'The instance was removed from this browser.';
					render();
				}),
			]),
		);

		const problems = WS.check({ presets: corePresets }).concat(
			pagesCheck().map((p) => ({ path: WS.htmlPath(p.path), text: pageCheckText(p) })),
		);
		if (problems.length) {
			content.appendChild(
				el('p', {
					class: 'cfg-problems-head',
					text: `${problems.length + (problems.length === 1 ? ' thing needs' : ' things need')} your attention:`,
				}),
			);
			content.appendChild(
				el(
					'ul',
					{ class: 'cfg-warnings' },
					problems.map((pr) => {
						const link = editLink(pr.path);
						return el('li', {}, [
							link && WS.has(pr.path) ? el('a', { href: link, text: pr.path }) : el('code', { text: pr.path }),
							` ${pr.text}`,
						]);
					}),
				),
			);
		} else {
			content.appendChild(
				el('p', {
					class: 'cfg-ok',
					text: 'Nothing found that openLitfass would refuse, and the categories and places used by the sources and inbox events all exist.',
				}),
			);
		}

		const body = el(
			'tbody',
			{},
			paths.map((path) => {
				const link = editLink(path);
				return el('tr', {}, [
					el('td', {}, [link ? el('a', { href: link, text: path }) : el('code', { text: path })]),
					el('td', { class: 'cfg-row-actions' }, [
						button(
							'Remove',
							() => {
								if (!window.confirm(`Remove ${path} from the loaded instance?`)) return;
								WS.remove(path);
								render();
							},
							'cfg-link cfg-danger',
						),
					]),
				]);
			}),
		);
		content.appendChild(
			el('div', { class: 'cfg-list' }, [
				el('table', {}, [
					el('thead', {}, [
						el('tr', {}, [el('th', { scope: 'col', text: 'File' }), el('th', { scope: 'col', text: '' })]),
					]),
					body,
				]),
			]),
		);
	}

	box.append(content, status, folderInput, filesInput);
	render();
	// the sources that name a preset are checked once the presets are there
	loadPresets().then((list) => {
		if (!list.length) return;
		corePresets = {};
		list.forEach((preset) => {
			corePresets[preset.name] = preset;
		});
		if (WS.active()) render();
	});
}

export { setUpWorkspace };
