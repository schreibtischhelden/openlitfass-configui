/* openLitfass config: sidebar navigation, menu toggle and theme switch on
   top of markdown-pages.js, which fills <header>, <main> and <footer>
   asynchronously and announces each region with the event "mdp:rendered". */

const THEME_KEY = 'ol-config-theme';

function systemTheme() {
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/* the theme switch at the end of the rendered sidebar */
export function enhanceSidebar(header) {
	const toggle = document.createElement('button');
	toggle.type = 'button';
	toggle.className = 'theme-toggle';
	function label() {
		const theme = document.documentElement.getAttribute('data-theme') || systemTheme();
		toggle.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
	}
	toggle.addEventListener('click', () => {
		const next = (document.documentElement.getAttribute('data-theme') || systemTheme()) === 'dark' ? 'light' : 'dark';
		if (next === systemTheme()) {
			document.documentElement.removeAttribute('data-theme');
			try {
				localStorage.removeItem(THEME_KEY);
			} catch {}
		} else {
			document.documentElement.setAttribute('data-theme', next);
			try {
				localStorage.setItem(THEME_KEY, next);
			} catch {}
		}
		label();
	});
	label();
	header.appendChild(toggle);
}

/* the menu button of the top bar, which is in index.html itself */
export function setUpMenu() {
	const button = document.querySelector('.menu-toggle');
	const sidebar = document.querySelector('header');
	if (button && sidebar) {
		button.addEventListener('click', () => {
			const open = sidebar.classList.toggle('open');
			button.setAttribute('aria-expanded', String(open));
		});
		// a section link only scrolls, so the open drawer would cover the target
		sidebar.addEventListener('click', (event) => {
			if (!sidebar.classList.contains('open') || !(/** @type {Element} */ (event.target).closest('a[href^="#"]')))
				return;
			sidebar.classList.remove('open');
			button.setAttribute('aria-expanded', 'false');
		});
	}
}
