/* The file a page shows, copies and downloads (pagestate.js): the loaded text
   while its content is the same. With the page of the categories. */
import { forgetBinding, forgetDraft } from '../../site/assets/drafts.js';
import { spec } from '../../site/assets/kinds/categories/page.js';
import { setUp } from '../../site/assets/pageshell.js';
import * as WS from '../../site/assets/workspace.js';
import { settle, type } from '../form/helpers.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const PAGE = 'categories';
/* keys in another order than the schema's, entries on one line, CRLF, no line break at the end */
const LOADED =
	'{\r\n    "categories": [\r\n        { "icon": ["M0 0h1"], "name": "Kino" },\r\n        { "name": "Musik", "icon": ["M0 0v1"] }\r\n    ],\r\n    "fallback": "Kino"\r\n}';

/* runs `use` with the page in the document */
async function withPage(use) {
	const main = document.createElement('main');
	main.innerHTML = '<div data-cfg-import></div><div data-cfg-form></div><div data-cfg-output></div>';
	document.body.append(main);
	try {
		await spec.prepare();
		setUp(main, spec, PAGE);
		await settle();
		const input = (path) => /** @type {any} */ (main.querySelector(`[name="${path}"]`));
		return await use({ main, input, shown: () => main.querySelector('pre code').textContent });
	} finally {
		main.remove();
	}
}

function forget() {
	forgetDraft(PAGE);
	forgetBinding(PAGE);
}

/* resolves once `root` shows `text` */
function shows(root, text) {
	return new Promise((done) => {
		const look = () => {
			if (!root.textContent.includes(text)) return;
			observer.disconnect();
			done(undefined);
		};
		const observer = new MutationObserver(look);
		observer.observe(root, { childList: true, characterData: true, subtree: true });
		look();
	});
}

/* loads LOADED like a file the user picks; reading it takes real time, which
   the virtual time of the test browser does not follow: no time limit here */
async function pick(main) {
	const input = /** @type {HTMLInputElement} */ (main.querySelector('input[type="file"]'));
	const picked = new DataTransfer();
	picked.items.add(new File([LOADED], 'categories.json', { type: 'application/json' }));
	input.files = picked.files;
	input.dispatchEvent(new Event('change'));
	await shows(main, 'Loaded categories.json');
	await settle();
}

test('page output: an imported file is given as loaded until its content changes, also after a reload', async () => {
	forget();
	try {
		await withPage(async ({ main, input, shown }) => {
			await pick(main);
			eq(shown(), LOADED);
			type(input('fallback'), 'Musik');
			await settle();
			eq(shown(), `${JSON.stringify({ ...JSON.parse(LOADED), fallback: 'Musik' }, null, 2)}\n`);
			type(input('fallback'), 'Kino');
			await settle();
			eq(shown(), LOADED);
		});
		await withPage(({ shown }) => eq(shown(), LOADED));
	} finally {
		forget();
	}
});

test('page output: a file of the instance is given as loaded, also when a change is taken back later', async () => {
	forget();
	const load = () => WS.importEntries([{ path: 'categories.json', read: async () => LOADED }], true);
	try {
		await load();
		await withPage(async ({ input, shown }) => {
			eq(shown(), LOADED);
			type(input('fallback'), 'Musik');
			await settle();
			ok(shown().startsWith('{\n  "categories"'));
			eq(shown(), WS.text('categories.json'));
		});
		await withPage(async ({ input, shown }) => {
			type(input('fallback'), 'Kino');
			await settle();
			eq([shown(), WS.text('categories.json')], [LOADED, LOADED]);
		});
	} finally {
		WS.clear();
		forget();
	}
});
