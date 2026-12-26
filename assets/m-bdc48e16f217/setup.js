/* Runs right after markdown-pages.js, before anything is rendered: the
   theme chosen earlier (no flash of the wrong theme), the renderer options
   and a mark on every rendered region. Not inline, because the Content
   Security Policy allows scripts from this site only. A classic script,
   not a module: a module runs only after the document is parsed. */
(function () {
	'use strict';
	try {
		var theme = localStorage.getItem('ol-config-theme');
		if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
	} catch {}

	if (window.MarkdownPages) {
		// The Markdown is wrapped for readable diffs; a line break is not a <br>.
		window.MarkdownPages.showdownOptions.simpleLineBreaks = false;
	}

	// A published site is stamped (scripts/stamp.sh): this script and the
	// Markdown files are in one directory named after their content, so that
	// a page from the cache never shows the text of another version. The
	// renderer asks for the files next to index.html; its requests are sent
	// to content/ next to this script. In the sources nothing is stamped and
	// nothing changes.
	var own = document.currentScript instanceof HTMLScriptElement ? document.currentScript.src : '';
	if (/\/assets\/m-[0-9a-f]+\/setup\.js$/.test(own)) {
		var site = new URL('.', location.href).href;
		var content = new URL('content/', own).href;
		var plainFetch = window.fetch;
		window.fetch = function (input, init) {
			if (typeof input === 'string' && input.indexOf(site) === 0) {
				var file = input.slice(site.length);
				if (/^((pages\/)?[^/?#]+\.md|menu[^/?#]*\.json)$/.test(file)) input = content + file;
			}
			return plainFetch.call(window, input, init);
		};
	}

	// The renderer starts as soon as its libraries are loaded and the document
	// is parsed, which can be before the modules of the site have run. The
	// mark tells assets/main.js which regions it has missed.
	document.addEventListener('mdp:rendered', function (event) {
		var region = event.detail && document.querySelector(event.detail.region);
		if (region) region.setAttribute('data-cfg-rendered', '');
	});
})();
