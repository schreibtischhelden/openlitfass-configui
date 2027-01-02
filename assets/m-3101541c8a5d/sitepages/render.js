/* openLitfass config: a page of the instance (site/<name>.md) as the HTML
   the site serves: rendered like the preview and wrapped in the frame of
   the core's static pages. */
import * as WS from '../workspace.js';
import { frameBody, frameHead, siteOf } from './frame.js';

/* the sidebar lists the h2/h3 with an id in <main>; a preview's own
   headings are not sections of this page */
function withoutHeadingIds(root) {
	root
		.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]')
		.forEach((heading) => heading.removeAttribute('id'));
}

function instancePage(markdown) {
	return Promise.resolve(window.MarkdownPages.ready).then(() => {
		const editor = window.markdownPagesEditor;
		if (!editor || typeof editor.htmlDocument !== 'function')
			throw new Error('The HTML pages need markdown-pages-editor with “Save HTML”.');
		const site = siteOf(WS.active() ? WS.get('instance.json') || {} : null, WS.has(WS.CUSTOM_SCRIPT));
		return editor.htmlDocument(frameBody(site, window.MarkdownPages.toHtml(markdown).trim()), {
			title: [editor.documentTitle(markdown), site.name].filter(Boolean).join(' – ') || 'Seite',
			lang: 'de',
			head: frameHead(site),
		});
	});
}

export { instancePage, withoutHeadingIds };
