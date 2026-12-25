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
	} catch (e) {}

	if (window.MarkdownPages) {
		// The Markdown is wrapped for readable diffs; a line break is not a <br>.
		window.MarkdownPages.showdownOptions.simpleLineBreaks = false;
	}

	// The renderer starts as soon as its libraries are loaded and the document
	// is parsed, which can be before the modules of the site have run. The
	// mark tells assets/main.js which regions it has missed.
	document.addEventListener('mdp:rendered', function (event) {
		var region = event.detail && document.querySelector(event.detail.region);
		if (region) region.setAttribute('data-cfg-rendered', '');
	});
})();
