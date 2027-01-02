/* openLitfass config: the start page: the form that loads an instance
   from a git repository. */
import { button, el } from '../elements.js';
import * as REPO from '../repo.js';
import { lastRepo, loadRepo } from './loading.js';

const PLACEHOLDERS = {
	github: 'https://github.com/owner/repository or owner/repository',
	codeberg: 'https://codeberg.org/owner/repository or owner/repository',
	gitlab: 'https://gitlab.com/group/project',
	forgejo: 'https://git.musterstadt.example/owner/repository',
};
const TARGET_DELAY = 600;

const showPlaceholder = (repo) => repo.address.setAttribute('placeholder', PLACEHOLDERS[repo.host.value] || '');

/* The address decides the branch field; the branch field only the note.
   Only an address with more than a branch after tree/ costs a request (the
   branch lookup); a newer run makes older ones moot. */
async function showTarget(repo, fromAddress) {
	const run = ++repo.analysis;
	if (!repo.address.value.trim()) {
		repo.target.textContent = '';
		if (fromAddress) repo.branch.value = '';
		return;
	}
	repo.target.textContent = 'Checking the address…';
	try {
		const target = await REPO.analyse(repo.host.value, repo.address.value, fromAddress ? '' : repo.branch.value);
		if (run !== repo.analysis) return;
		if (fromAddress) repo.branch.value = target.repo.ref;
		repo.target.textContent = `Reads ${REPO.describe(target)}.${
			target.guessed ? ' No branch or tag of that name was found; check the branch.' : ''
		}`;
	} catch (e) {
		if (run === repo.analysis) repo.target.textContent = e.message;
	}
}

function showTargetSoon(repo, fromAddress) {
	clearTimeout(repo.timer);
	repo.timer = setTimeout(() => showTarget(repo, fromAddress), TARGET_DELAY);
}

/* an address of a known server chooses its hosting */
function addressTyped(repo) {
	const match = REPO.presets().find((p) => p.server && repo.address.value.trim().indexOf(`${p.server}/`) === 0);
	if (match && repo.host.value !== match.id) {
		repo.host.value = match.id;
		showPlaceholder(repo);
	}
	showTargetSoon(repo, true);
}

function listen(ws, repo) {
	repo.host.addEventListener('change', () => {
		showPlaceholder(repo);
		showTarget(repo, true);
	});
	repo.address.addEventListener('input', () => addressTyped(repo));
	repo.branch.addEventListener('input', () => showTargetSoon(repo, false));
	repo.form.addEventListener('submit', (event) => {
		event.preventDefault();
		clearTimeout(repo.timer);
		loadRepo(ws, repo.host.value, repo.address.value, repo.branch.value);
	});
}

/* shows the form, filled in with the repository loaded last */
function openRepoForm(repo) {
	const last = lastRepo();
	if (last && REPO.preset(last.preset) && !repo.address.value) {
		repo.host.value = last.preset;
		repo.address.value = last.url;
		repo.branch.value = last.ref || '';
		showTarget(repo, false);
	}
	showPlaceholder(repo);
	repo.form.hidden = false;
	repo.address.focus();
}

function inputs() {
	return {
		host: el(
			'select',
			{ id: 'cfg-repo-host' },
			REPO.presets().map((p) => el('option', { value: p.id, text: p.label })),
		),
		address: el('input', {
			id: 'cfg-repo-address',
			type: 'text',
			inputmode: 'url',
			autocomplete: 'off',
			spellcheck: 'false',
			required: '',
		}),
		branch: el('input', {
			id: 'cfg-repo-branch',
			type: 'text',
			autocomplete: 'off',
			spellcheck: 'false',
			placeholder: 'the default branch',
		}),
		target: el('p', { class: 'cfg-hint cfg-repo-target', 'aria-live': 'polite' }),
	};
}

/* the form and its state; `open` shows it */
function repoForm(ws) {
	const repo = Object.assign(inputs(), { form: null, analysis: 0, timer: null, open: () => openRepoForm(repo) });
	repo.form = el('form', { class: 'cfg-repo', hidden: '', novalidate: '' }, [
		el('label', { for: 'cfg-repo-host', text: 'Hosting' }),
		repo.host,
		el('label', { for: 'cfg-repo-address', text: 'Repository' }),
		repo.address,
		el('p', {
			class: 'cfg-hint',
			text: 'A public repository, its address as copied from the browser. It may name a branch and the folder of the instance (…/tree/main/instance). The page reads instance.json, categories.json, places.json, holidays.json, sources/ and inbox/ straight from the server; the server has to allow that (CORS).',
		}),
		el('label', { for: 'cfg-repo-branch', text: 'Branch' }),
		repo.branch,
		el('p', { class: 'cfg-hint', text: 'Filled in from the address; change it to read another branch or tag.' }),
		repo.target,
		el('p', { class: 'cfg-actions' }, [
			el('button', { type: 'submit', class: 'cfg-button cfg-primary', text: 'Load' }),
			button('Cancel', () => {
				repo.form.hidden = true;
			}),
		]),
	]);
	listen(ws, repo);
	return repo;
}

export { repoForm };
