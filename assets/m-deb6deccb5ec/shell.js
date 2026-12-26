/* openLitfass config: menu toggle, theme switch, page title and group line on
   top of markdown-pages.js, which fills <header>, <main> and <footer>
   asynchronously and announces each region with the event "mdp:rendered". */

const THEME_KEY = 'ol-config-theme';
const SITE_NAME = 'openLitfass config';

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
	// loaded when the menu is there, not before the page shows
	import('./menu/tree.js').then((tree) => tree.setUpTree(header));
}

/* the name of the menu group the current page stands in, as a line above its
   heading; the style sheet shows it on narrow screens only, where the menu is
   closed */
async function addGroupLine(heading) {
	const page = new URLSearchParams(location.search).get('page');
	const menu = page && (await window.MarkdownPages?.loadMenu());
	const group = menu?.main.find((item) =>
		item.children.some((child) => new URL(child.href, location.href).searchParams.get('page') === page),
	);
	if (!group) return;
	const line = document.createElement('p');
	line.className = 'cfg-group';
	line.textContent = group.title;
	heading.before(line);
}

export function setUpHeading(main) {
	const heading = main.querySelector('h1');
	if (!heading) return;
	// the renderer writes its own title right after it has announced the region
	queueMicrotask(() => {
		document.title = `${heading.textContent} – ${SITE_NAME}`;
	});
	addGroupLine(heading);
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
	}
}
