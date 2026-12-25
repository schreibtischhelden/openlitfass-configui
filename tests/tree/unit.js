/* The tree of the menu (site/assets/menu/treemodel.js) and what keeps the
   loaded state of changed files (site/assets/originals.js). */
import { buildTree, fileHref, requestedPath, stemOf } from '../../site/assets/menu/treemodel.js';
import * as ORIG from '../../site/assets/originals.js';
import { eq, ok, test } from '../sourcetest/harness.js';

const now = (more) =>
	Object.assign(
		{
			name: 'Kiez',
			schema: '0.16.0',
			paths: ['instance.json', 'sources/kino.json', 'inbox/fest.json', 'site/impressum.md'],
			changed: new Set(),
			problems: [],
			page: '',
			file: null,
		},
		more,
	);

test('tree: files are listed by name without .json, with the address of their form', () => {
	const tree = buildTree(now({}));
	eq(tree.head, { name: 'Kiez', files: 4, schema: '0.16.0' });
	eq(
		tree.groups.source.items.map((item) => [item.name, item.href]),
		[['kino', '?page=source&file=kino']],
	);
	eq(tree.groups.inbox.count, 1);
	eq(tree.groups.source.add, { href: '?page=source&new', current: false });
});

test('tree: a source is named by its label, the file name stays', () => {
	const tree = buildTree(
		now({
			paths: ['sources/kino.json', 'sources/buehne.json'],
			labels: { 'sources/kino.json': 'Beispiel-Kino' },
		}),
	);
	eq(
		tree.groups.source.items.map((item) => [item.label, item.name]),
		[
			['Beispiel-Kino', 'kino'],
			['', 'buehne'],
		],
	);
});

test('tree: a single file that is not there is marked, changes and problems too', () => {
	const tree = buildTree(
		now({
			changed: new Set(['instance.json', 'sources/kino.json']),
			problems: [{ path: 'sources/kino.json' }, { path: 'sources/kino.json' }, { path: 'site/impressum.html' }],
		}),
	);
	eq(tree.entries.places, { loaded: false, changed: false, problems: 0 });
	eq(tree.entries.instance, { loaded: true, changed: true, problems: 0 });
	eq(tree.entries.pages, { loaded: true, changed: false, problems: 1 });
	eq(tree.groups.source.problems, 2);
	ok(tree.groups.source.items[0].changed);
	eq(tree.total, 3);
});

test('tree: the current file is marked, else "Add" on its page', () => {
	const open = buildTree(now({ page: 'source', file: 'sources/kino.json' }));
	ok(open.groups.source.items[0].current);
	ok(!open.groups.source.add.current);
	ok(buildTree(now({ page: 'source' })).groups.source.add.current);
	ok(!buildTree(now({ page: 'inbox' })).groups.source.add.current);
});

test('tree: a long list starts closed unless its page is shown', () => {
	const paths = Array.from({ length: 9 }, (_, i) => `sources/s${i}.json`);
	ok(!buildTree(now({ paths: paths })).groups.source.open);
	ok(buildTree(now({ paths: paths, page: 'source' })).groups.source.open);
	ok(buildTree(now({ paths: paths.slice(1) })).groups.source.open);
});

test('tree: the address of a file and back', () => {
	eq(stemOf('sources/beispiel-buehne.json'), 'beispiel-buehne');
	eq(fileHref('inbox', 'inbox/a b.json'), '?page=inbox&file=a%20b');
	eq(requestedPath('sources/', 'kino'), 'sources/kino.json');
	eq(requestedPath('sources/', 'kino.json'), 'sources/kino.json');
	eq(requestedPath('sources/', 'sources/kino.json'), 'sources/kino.json');
	eq(requestedPath('sources/', null), null);
});

/** @returns {ORIG.State} */
const state = () => ({ files: { 'sources/a.json': 'loaded\n' } });

const change = (s, path, text) => {
	ORIG.remember(s, path);
	s.files[path] = text;
	ORIG.settle(s, path);
};

test('originals: a change can be told and taken back, byte for byte', () => {
	const s = state();
	change(s, 'sources/a.json', 'new');
	change(s, 'sources/a.json', 'newer');
	ok(ORIG.canDiscard(s, 'sources/a.json'));
	eq(ORIG.revert(s, 'sources/a.json'), 'sources/a.json');
	eq(s.files, { 'sources/a.json': 'loaded\n' });
	ok(!ORIG.isChanged(s, 'sources/a.json'));
});

test('originals: a file as loaded is not changed, an added one cannot be discarded', () => {
	const s = state();
	change(s, 'sources/a.json', 'new');
	change(s, 'sources/a.json', 'loaded\n');
	ok(!ORIG.isChanged(s, 'sources/a.json'));
	change(s, 'sources/b.json', 'added');
	ok(ORIG.isChanged(s, 'sources/b.json'));
	ok(!ORIG.canDiscard(s, 'sources/b.json'));
});

test('originals: a renamed file goes back to its name', () => {
	const s = state();
	ORIG.carry(s, 'sources/a.json', 'sources/b.json');
	s.files = { 'sources/b.json': s.files['sources/a.json'] };
	ORIG.settle(s, 'sources/b.json');
	ok(ORIG.isChanged(s, 'sources/b.json'));
	eq(ORIG.revert(s, 'sources/b.json'), 'sources/a.json');
	eq(s.files, { 'sources/a.json': 'loaded\n' });
});

test('originals: a snapshot brings a removed file back with its state', () => {
	const s = state();
	change(s, 'sources/a.json', 'new');
	const saved = ORIG.snapshot(s, ['sources/a.json']);
	delete s.files['sources/a.json'];
	ORIG.drop(s, 'sources/a.json');
	ORIG.restore(s, saved);
	eq(s.files['sources/a.json'], 'new');
	eq(ORIG.revert(s, 'sources/a.json'), 'sources/a.json');
});
