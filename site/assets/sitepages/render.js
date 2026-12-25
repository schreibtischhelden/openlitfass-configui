/* openLitfass config: a page of the instance (site/<name>.md) as the HTML
   the site serves. */
import * as WS from '../workspace.js';

/* the sidebar lists the h2/h3 with an id in <main>; a preview's own
   headings are not sections of this page */
function withoutHeadingIds(root) {
	root
		.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]')
		.forEach((heading) => heading.removeAttribute('id'));
}

/* The instance gets each page twice: site/<name>.md stays the
   source the config UI edits, site/<name>.html is what the site serves.
   The HTML is rendered like the preview and wrapped in the frame of the
   core's static pages (web/templates/layout.html): its styles,
   js/settings.js and the instance script site/custom-script.js. */
const THEME_SCRIPT =
	'<script>try{var s=JSON.parse(localStorage.getItem("openlitfass:settings")||"{}"),t=s&&s.theme||localStorage.getItem("openlitfass:theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>';

function escapeHtml(text) {
	return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* a link from instance.json, only if it is a web address or a path */
function pageHref(url) {
	const value = typeof url === 'string' ? url.trim() : '';
	return value && (/^https?:\/\//i.test(value) || !/^[a-z][a-z0-9+.-]*:/i.test(value)) ? escapeHtml(value) : '';
}

/* without a loaded instance: the usual file names and the instance script */
function instancePage(markdown) {
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	return Promise.resolve(window.MarkdownPages.ready).then(() => {
		const editor = window.markdownPagesEditor;
		if (!editor || typeof editor.htmlDocument !== 'function')
			throw new Error('The HTML pages need markdown-pages-editor with “Save HTML”.');
		const inst = WS.active() ? WS.get('instance.json') || {} : null;
		const name = inst && typeof inst.name === 'string' ? inst.name.trim() : '';
		const imprint = pageHref(inst ? inst.imprintUrl : 'impressum.html');
		const privacy = pageHref(inst ? inst.privacyUrl : 'datenschutz.html');
		const head = [
			'<link rel="icon" href="favicon.svg" type="image/svg+xml">',
			THEME_SCRIPT,
			'<script src="js/settings.js" defer></script>',
			'<link rel="stylesheet" href="css/tokens.css">',
			'<link rel="stylesheet" href="css/theme.css">',
			'<link rel="stylesheet" href="css/style.css">',
			!inst || WS.has(WS.CUSTOM_SCRIPT) ? '<script src="custom-script.js" defer></script>' : '',
		];
		const body = [
			'<div class="app static-page">',
			'  <header class="app-header">',
			'    <div class="app-header__inner">',
			`      <a class="logo" href="./"><span>${escapeHtml(name || 'Zum Kalender')}</span></a>`,
			'    </div>',
			'  </header>',
			'  <main class="content" id="main">',
			window.MarkdownPages.toHtml(markdown).trim(),
			'    <footer class="site-footer">',
			'      <a href="./">Zum Kalender</a>',
			'      <a href="termine/">Alle Termine</a>',
			imprint ? `      <a href="${imprint}">Impressum</a>` : '',
			privacy ? `      <a href="${privacy}">Datenschutz</a>` : '',
			'      <a href="./#einstellungen">Einstellungen</a>',
			'    </footer>',
			'  </main>',
			'</div>',
		];
		return editor.htmlDocument(body.filter(Boolean).join('\n'), {
			title: [editor.documentTitle(markdown), name].filter(Boolean).join(' – ') || 'Seite',
			lang: 'de',
			head: head.filter(Boolean).join('\n'),
		});
	});
}

export { instancePage, withoutHeadingIds };
