/* openLitfass config: the start page: what openLitfass would refuse in the
   loaded instance, each with the way to the file. */
import { el } from '../elements.js';
import { pageCheckText, pagesCheck } from '../sitepages/check.js';
import * as WS from '../workspace.js';
import { editLink } from './editlinks.js';
import { describeProblem } from './problemtext.js';

const NOTHING =
	'Nothing found that openLitfass would refuse, and the categories and places used by the sources and inbox events all exist.';
/* the schema of an older format did not load */
const UNCHECKED =
	'The fields and values could not be checked, because a part of this page did not load. Reload the page. The categories and places used by the sources and inbox events all exist.';

/* what openLitfass would refuse in the loaded instance */
function instanceProblems(presets) {
	return WS.check({ presets: presets }).concat(
		pagesCheck().map((p) => ({ path: WS.htmlPath(p.path), type: 'html', detail: pageCheckText(p) })),
	);
}

function entry(problem, files) {
	const said = describeProblem(problem, files);
	const href = editLink(problem.path, said.field);
	return el(
		'li',
		{},
		[
			el('p', { class: 'cfg-problem-name' }, [el('strong', { text: said.name }), ' ', el('code', { text: said.file })]),
			el('p', { text: said.place ? `${said.place}: ${said.text}` : said.text }),
		]
			.concat(said.consequence ? [el('p', { text: said.consequence })] : [])
			.concat(href ? [el('p', {}, [el('a', { href: href, text: said.link })])] : []),
	);
}

function problemNodes(ws) {
	const list = instanceProblems(ws.corePresets);
	if (!list.length) return [el('p', { class: 'cfg-ok', text: WS.schemaCore() ? NOTHING : UNCHECKED })];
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
