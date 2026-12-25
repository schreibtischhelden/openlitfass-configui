/* openLitfass config: the entry module, the only script of the site that
   index.html loads besides the renderer and assets/setup.js. The other
   modules only export functions; this one calls them when markdown-pages.js
   has rendered a region and announces it with the event "mdp:rendered".

   The renderer does not wait for the modules: it renders once its libraries
   are loaded and the document is parsed, and a module runs only after that.
   A region can therefore be rendered before the listener below exists.
   assets/setup.js, a classic script that runs before the renderer starts,
   marks every rendered region with data-cfg-rendered; the regions marked
   by the time this module runs are set up at once. */
import { setUpComposePage } from './composeform.js';
import { setUpPage } from './configui.js';
import { enhanceSidebar, setUpHeading, setUpMenu } from './shell.js';
import { setUpThemePage } from './themeform.js';

const REGIONS = {
	header: enhanceSidebar,
	main: (main) => {
		setUpHeading(main);
		setUpPage(main);
		setUpThemePage(main);
		setUpComposePage(main);
	},
};

setUpMenu();

document.addEventListener('mdp:rendered', (event) => {
	const region = event.detail?.region;
	if (Object.hasOwn(REGIONS, region)) REGIONS[region](document.querySelector(region));
});

// no event can fire between the listener above and this loop: both run in
// one task
Object.keys(REGIONS).forEach((region) => {
	const element = document.querySelector(`${region}[data-cfg-rendered]`);
	if (element) REGIONS[region](element);
});
