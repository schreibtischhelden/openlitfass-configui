/* openLitfass config: the start page: what openLitfass would refuse in the
   loaded instance, each with the way to the file. */
import { el } from '../elements.js';
import { pageCheckText, pagesCheck } from '../sitepages/check.js';
import * as WS from '../workspace.js';
import { editLink } from './editlinks.js';
import { describeProblem } from './problemtext.js';

const NOTHING =
	'Nothing found that openLitfass would refuse, and the categories and places used by the sources and inbox events all exist.';
/* an instance in an older format is not checked field by field */
const NOTHING_YET =
	'Fields and values are checked once the instance is updated. The categories and places used by the sources and inbox events all exist.';

/* what openLitfass would refuse in the loaded instance */
function instanceProblems(presets) {
	return WS.check({ presets: presets }).concat(
		pagesCheck().map((p) => ({ path: WS.htmlPath(p.path), type: 'html', detail: pageCheckText(p) })),
	);
}

function entry(problem, files) {
	const said = describeProblem(problem, files);
	const href = editLink(problem.path);
	return el(
		'li',
		{},
		[
			el('p', { class: 'cfg-problem-name' }, [el('strong', { text: said.name }), ' ', el('code', { text: said.file })]),
			el('p', { text: said.place ? `${said.place}: ${said.text}` : said.text }),
		].concat(href ? [el('p', {}, [el('a', { href: href, text: said.link })])] : []),
	);
}

/* outdated: the instance waits for an update */
function problemNodes(ws, outdated) {
	const list = instanceProblems(ws.corePresets);
	if (!list.length) return [el('p', { class: 'cfg-ok', text: outdated ? NOTHING_YET : NOTHING })];
	const files = WS.files();
	return [
		el('h3', {
			text: `${list.length}${list.length === 1 ? ' problem' : ' problems'} openLitfass would refuse`,
		}),
		el(
			'ul',
			{ class: 'cfg-problems' },
			list.map((problem) => entry(problem, files)),
		),
	];
}

export { instanceProblems, problemNodes };
