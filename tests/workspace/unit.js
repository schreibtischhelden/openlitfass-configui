/* The pure parts of the loaded instance (site/assets/instancefiles.js,
   daylists.js, references.js), the folder walk of the git host plugins and
   the text of the icon picker. */
import { dayListProblems } from '../../site/assets/daylists.js';
import { host as forgejo } from '../../site/assets/hosts/forgejo.js';
import { host as gitlab } from '../../site/assets/hosts/gitlab.js';
import { resultText } from '../../site/assets/iconpicker.js';
import { classify, pagelessFiles, sortedPaths, stripTop } from '../../site/assets/instancefiles.js';
import { categoryRefs, dayListRefs, placeRefs } from '../../site/assets/references.js';
import { eq, test } from '../sourcetest/harness.js';

/* ---------- paths ---------- */

test('instance files: a picked file goes where it belongs', () => {
	eq(classify('Sources/a.json', '{}'), 'sources/a.json');
	eq(classify('theme.css', ''), 'site/css/theme.css');
	eq(classify('a.json', '{"type":"rss","url":"https://example.test"}'), 'sources/a.json');
	eq(classify('a.json', '{"title":"x","date":"2026-05-09"}'), 'inbox/a.json');
	eq(classify('data/events.json', '{}'), '');
});

test('instance files: only a folder that is not part of the layout is stripped', () => {
	eq(stripTop(['mine/instance.json', 'mine/sources/a.json'])('mine/sources/a.json'), 'sources/a.json');
	eq(stripTop(['sources/a.json', 'sources/b.json'])('sources/a.json'), 'sources/a.json');
});

test('instance files: they are listed root, sources, inbox, texts', () => {
	const files = { 'site/about.md': '', 'inbox/a.json': '', 'sources/a.json': '', 'instance.json': '' };
	eq(sortedPaths(files), ['instance.json', 'sources/a.json', 'inbox/a.json', 'site/about.md']);
});

test('instance files: those without a page that removes them', () => {
	const files = {
		'instance.json': '{}',
		'places.json': '[',
		'sources/a.json': '{}',
		'sources/b.json': '[]',
		'inbox/a.json': '{}',
		'site/about.md': '',
		'site/about.html': '',
		'site/old.html': '',
		'site/custom-script.js': '',
		'site/css/theme.css': '',
	};
	const without = ['places.json', 'sources/b.json', 'site/custom-script.js', 'site/old.html'];
	eq(pagelessFiles(files, false), without);
	eq(pagelessFiles(files, true), [
		'places.json',
		'sources/b.json',
		'site/css/theme.css',
		'site/custom-script.js',
		'site/old.html',
	]);
	eq(pagelessFiles({ 'instance.json': '{}', 'site/about.md': '' }, false), []);
});

/* ---------- references ---------- */

const files = {
	'sources/a.json': JSON.stringify({
		categoryMap: { Konzert: 'Music' },
		categoryRules: [{ regex: 'x', category: 'Film' }],
		categories: ['Art'],
		mapping: { category: { default: 'Other' }, placeRef: { default: 'hall' } },
	}),
	'inbox/a.json': JSON.stringify({ category: 'Music', place: 'hall', repeat: { dates: ['05-09', 'holidays'] } }),
};

test('references: every name of a category, a place and a day list is found', () => {
	eq(
		categoryRefs(files).map((r) => r.value),
		['Music', 'Film', 'Art', 'Other', 'Music'],
	);
	eq(
		placeRefs(files).map((r) => r.value),
		['hall', 'hall'],
	);
	eq(
		dayListRefs(files).map((r) => r.value),
		['holidays'],
	);
});

test('references: places.json names the day list of the public holidays', () => {
	const file = { 'places.json': JSON.stringify({ publicHolidays: 'holidays', places: [] }) };
	const obj = JSON.parse(file['places.json']);
	const [found] = dayListRefs(file);
	eq([found.path, found.value], ['places.json', 'holidays']);
	found.set(obj, 'closed');
	eq(obj.publicHolidays, 'closed');
});

test('references: set() renames in the parsed file', () => {
	const obj = JSON.parse(files['inbox/a.json']);
	dayListRefs(files, 'inbox/a.json')[0].set(obj, 'closed');
	eq(obj.repeat.dates, ['05-09', 'closed']);
});

test('day lists: a list that includes itself is reported once', () => {
	const got = dayListProblems({ a: ['b'], b: ['a'] });
	eq(got.length, 1);
	eq(got[0], { path: 'a', code: 'list-cycle', values: { chain: 'a → b → a' } });
});

/* ---------- git hosts ---------- */

const repo = () => ({
	server: 'https://example.test',
	project: 'o/r',
	dir: 'i',
	ref: '',
	folders: ['site', 'site/css'],
});

/* answers each listing with the items of the folder the address names */
function fakeHttp(folders, type) {
	const asked = [];
	const http = {
		json: async (url) => {
			asked.push(url);
			const path =
				type === 'tree'
					? new URL(url).searchParams.get('path')
					: new URL(url).pathname.split('/contents/')[1].replace(/\/$/, '');
			return folders[path];
		},
		encodePath: (path) => path,
		text: async () => '',
	};
	return { http: http, asked: asked };
}

const layout = (file, folder) => ({
	i: [
		{ type: file, name: 'instance.json' },
		{ type: folder, name: 'Site' },
	],
	'i/Site': [{ type: file, name: 'about.md' }],
});

test('git hosts: forgejo lists the wanted folders that exist', async () => {
	const fake = fakeHttp(layout('file', 'dir'), 'contents');
	const got = await forgejo.list(repo(), fake.http);
	eq(
		got.map((f) => f.path),
		['instance.json', 'Site/about.md'],
	);
	eq(fake.asked.length, 2);
});

test('git hosts: gitlab lists the wanted folders that exist', async () => {
	const fake = fakeHttp(layout('blob', 'tree'), 'tree');
	const got = await gitlab.list(repo(), fake.http);
	eq(
		got.map((f) => f.path),
		['instance.json', 'Site/about.md'],
	);
	eq(fake.asked.length, 2);
});

/* ---------- icon picker ---------- */

test('icon picker: says how many icons it found', () => {
	eq(resultText(10, [], 0), 'Type a word to search 10 icons.');
	eq(resultText(10, ['a', 'b'], 1), '1 icon for a, b.');
	eq(resultText(10, ['a', 'b', 'c', 'd', 'e', 'f', 'g'], 2), '2 icons for a, b, c, d, e, f, ….');
});
