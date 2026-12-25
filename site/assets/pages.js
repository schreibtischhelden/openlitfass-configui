/* openLitfass config: what the rendered page holds and the modules that set
   it up. A page loads only the modules it needs. */
import { schemaReady } from './workspace.js';

/* the pages that edit one kind of file of an instance, by ?page= */
const KINDS = {
	instance: () => import('./kinds/instance/page.js'),
	categories: () => import('./kinds/categories/page.js'),
	places: () => import('./kinds/places/page.js'),
	holidays: () => import('./kinds/holidays/page.js'),
	inbox: () => import('./kinds/inbox/page.js'),
	source: () => import('./kinds/source/page.js'),
};

/* parts of a page, by the element that holds them */
const PARTS = {
	'[data-cfg-workspace]': async (_main, box) =>
		(await import('./workspaceui/panel.js')).setUpWorkspace(box, Object.keys(KINDS)),
	'[data-cfg-pages]': async (_main, box) => (await import('./sitepages/editor.js')).setUpPages(box),
	'[data-cfg-legal]': async (main, box) => (await import('./legal/page.js')).setUpLegal(main, box),
	'[data-cfg-theme]': async (main) => (await import('./themeform.js')).setUpThemePage(main),
	'[data-cfg-compose]': async (main) => (await import('./composeform.js')).setUpComposePage(main),
};

function currentPage() {
	return new URLSearchParams(window.location.search).get('page') || '';
}

async function setUpKind(main, page) {
	const [kind, shell] = await Promise.all([KINDS[page](), import('./pageshell.js')]);
	// a page built from the schema loads it first
	await kind.spec.prepare?.();
	shell.setUp(main, kind.spec, page);
}

/* sets up what the rendered page holds: its forms, the loaded instance,
   the pages of the instance, the legal pages, the theme and the compose
   generator */
async function setUpPage(main) {
	const page = currentPage();
	// the check of an instance in an older format needs its schema
	await schemaReady();
	const jobs = Object.hasOwn(KINDS, page) ? [setUpKind(main, page)] : [];
	Object.keys(PARTS).forEach((selector) => {
		const box = main.querySelector(selector);
		if (box) jobs.push(PARTS[selector](main, box));
	});
	return Promise.all(jobs);
}

export { KINDS, setUpPage };
