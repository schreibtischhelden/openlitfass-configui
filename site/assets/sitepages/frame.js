/* openLitfass config: the frame of a page of the instance: the head and
   the body the core's static pages have (web/templates/layout.html), around
   the rendered Markdown. No DOM.

   The instance gets each page twice: site/<name>.md stays the source the
   config UI edits, site/<name>.html is what the site serves. */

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

/**
 * What the frame takes from the instance. Without a loaded instance
 * (`inst` null): the usual file names and the instance script.
 *
 * @param {Record<string, any> | null} inst instance.json
 * @param {boolean} hasScript whether the instance has site/custom-script.js
 * @returns {{ name: string, imprint: string, privacy: string, script: boolean }}
 */
function siteOf(inst, hasScript) {
	return {
		name: inst && typeof inst.name === 'string' ? inst.name.trim() : '',
		imprint: pageHref(inst ? inst.imprintUrl : 'impressum.html'),
		privacy: pageHref(inst ? inst.privacyUrl : 'datenschutz.html'),
		script: !inst || hasScript,
	};
}

/* the lines of the head: the styles of the core, js/settings.js and the
   instance script site/custom-script.js */
function frameHead(site) {
	return [
		'<link rel="icon" href="favicon.svg" type="image/svg+xml">',
		THEME_SCRIPT,
		'<script src="js/settings.js" defer></script>',
		'<link rel="stylesheet" href="css/tokens.css">',
		'<link rel="stylesheet" href="css/theme.css">',
		'<link rel="stylesheet" href="css/style.css">',
		site.script ? '<script src="custom-script.js" defer></script>' : '',
	]
		.filter(Boolean)
		.join('\n');
}

/* the body around the rendered content */
function frameBody(site, content) {
	return [
		'<div class="app static-page">',
		'  <header class="app-header">',
		'    <div class="app-header__inner">',
		`      <a class="logo" href="./"><span>${escapeHtml(site.name || 'Zum Kalender')}</span></a>`,
		'    </div>',
		'  </header>',
		'  <main class="content" id="main">',
		content,
		'    <footer class="site-footer">',
		'      <a href="./">Zum Kalender</a>',
		'      <a href="termine/">Alle Termine</a>',
		site.imprint ? `      <a href="${site.imprint}">Impressum</a>` : '',
		site.privacy ? `      <a href="${site.privacy}">Datenschutz</a>` : '',
		'      <a href="./#einstellungen">Einstellungen</a>',
		'    </footer>',
		'  </main>',
		'</div>',
	]
		.filter(Boolean)
		.join('\n');
}

export { escapeHtml, frameBody, frameHead, pageHref, siteOf };
