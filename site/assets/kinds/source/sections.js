/* openLitfass config: the source page: the chosen type and preset and the
   sections of the page that apply to them. */
import { getValue } from '../../formfields.js';
import { SOURCE_SECTIONS, TYPES } from './fields.js';

function sourceType(ctx) {
	const type = getValue(ctx.main, 'type');
	return TYPES.indexOf(type) >= 0 ? type : 'ical';
}

/* the chosen preset's name, '' for none */
function presetName(ctx) {
	const name = getValue(ctx.main, 'preset');
	return name && name !== 'none' ? name : '';
}

function showSection(main, id, hidden) {
	const heading = document.getElementById(id);
	if (!heading || !main.contains(heading)) return;
	const level = Number(heading.tagName.slice(1));
	heading.hidden = hidden;
	for (let node = heading.nextElementSibling; node; node = node.nextElementSibling) {
		if (/^H[1-6]$/.test(node.tagName) && Number(node.tagName.slice(1)) <= level) break;
		/** @type {HTMLElement} */ (node).hidden = hidden;
	}
}

/* shows the sections of the chosen type: a heading and everything up to
   the next heading of the same or a higher level. With a preset, the
   preset provides type, address and the type's options. */
function showSections(main, type, preset) {
	showSection(main, 'type-and-address', !!preset);
	showSection(main, 'steps', !!preset);
	showSection(main, 'repeat-the-main-request', !!preset);
	Object.keys(SOURCE_SECTIONS).forEach((id) => {
		// a preset sets the type; its file may still name the opening hours
		const hidden = preset ? id !== 'opening-hours' : SOURCE_SECTIONS[id].indexOf(type) < 0;
		showSection(main, id, hidden);
	});
}

export { presetName, showSection, showSections, sourceType };
