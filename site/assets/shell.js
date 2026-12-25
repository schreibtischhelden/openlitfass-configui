/* openLitfass config: sidebar navigation, menu toggle and theme switch on
   top of markdown-pages.js, which fills <header>, <main> and <footer>
   asynchronously and announces each region with the event "mdp:rendered". */

var THEME_KEY = 'ol-config-theme';

function systemTheme() {
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/* the theme switch at the end of the rendered sidebar */
export function enhanceSidebar(header) {
	var toggle = document.createElement('button');
	toggle.type = 'button';
	toggle.className = 'theme-toggle';
	function label() {
		var theme = document.documentElement.getAttribute('data-theme') || systemTheme();
		toggle.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
	}
	toggle.addEventListener('click', function () {
		var next = (document.documentElement.getAttribute('data-theme') || systemTheme()) === 'dark' ? 'light' : 'dark';
		if (next === systemTheme()) {
			document.documentElement.removeAttribute('data-theme');
			try {
				localStorage.removeItem(THEME_KEY);
			} catch (e) {}
		} else {
			document.documentElement.setAttribute('data-theme', next);
			try {
				localStorage.setItem(THEME_KEY, next);
			} catch (e) {}
		}
		label();
	});
	label();
	header.appendChild(toggle);
}

/* the menu button of the top bar, which is in index.html itself */
export function setUpMenu() {
	var button = document.querySelector('.menu-toggle');
	var sidebar = document.querySelector('header');
	if (button && sidebar) {
		button.addEventListener('click', function () {
			var open = sidebar.classList.toggle('open');
			button.setAttribute('aria-expanded', String(open));
		});
		// a section link only scrolls, so the open drawer would cover the target
		sidebar.addEventListener('click', function (event) {
			if (!sidebar.classList.contains('open') || !event.target.closest('a[href^="#"]')) return;
			sidebar.classList.remove('open');
			button.setAttribute('aria-expanded', 'false');
		});
	}
}
