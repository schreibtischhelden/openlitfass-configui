/* openLitfass config: the entry module, the only script of the site that
   index.html loads besides the renderer and assets/setup.js. The other
   modules only export functions; this one calls them when markdown-pages.js
   has rendered a region and announces it with the event "mdp:rendered".

   The renderer waits for DOMContentLoaded before it renders anything, and
   a module script runs before that event, as a deferred script does. So
   the listener below is always in place before the first event. */
import { setUpComposePage } from './composegen.js';
import { setUpPage } from './configui.js';
import { enhanceSidebar, setUpMenu } from './shell.js';
import { setUpThemePage } from './themeform.js';

setUpMenu();

document.addEventListener('mdp:rendered', (event) => {
	if (!event.detail) return;
	if (event.detail.region === 'header') enhanceSidebar(document.querySelector('header'));
	if (event.detail.region !== 'main') return;
	const main = document.querySelector('main');
	setUpPage(main);
	setUpThemePage(main);
	setUpComposePage(main);
});
