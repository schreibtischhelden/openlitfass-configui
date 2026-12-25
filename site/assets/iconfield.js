/* openLitfass config: an icon textarea with the icon picker and a live
   preview. */
import { button, el } from './elements.js';
import { field, getValue } from './formfields.js';
import { parseIcon } from './iconpaths.js';
import * as ICON_PICKER from './iconpicker.js';

const TABLER_URL = 'https://github.com/tabler/tabler-icons';

function iconPreview(paths) {
	const ns = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('width', '24');
	svg.setAttribute('height', '24');
	svg.setAttribute('class', 'cfg-icon');
	svg.setAttribute('aria-hidden', 'true');
	(paths || []).forEach((d) => {
		const path = document.createElementNS(ns, 'path');
		path.setAttribute('d', d);
		svg.appendChild(path);
	});
	return svg;
}

/* live icon preview below an icon textarea */
function iconField(root, name, labelName) {
	const area = field(root, name);
	if (!area) return;
	const preview = el('div', { class: 'cfg-icon-preview', 'aria-live': 'polite' });
	const pick = button('Pick an icon…', () => {
		ICON_PICKER.open(tools, getValue(root, labelName), (paths) => {
			area.value = paths.join('\n');
			area.dispatchEvent(new Event('input', { bubbles: true }));
			area.focus();
		});
	});
	const tools = el('p', { class: 'cfg-icon-tools' }, [
		pick,
		' Suggestions from the name. Or copy the SVG of an icon from ',
		el('a', { href: TABLER_URL, target: '_blank', rel: 'noopener', text: 'Tabler Icons' }),
		' (outline, MIT Licence) and paste it here.',
	]);
	const after = area.nextElementSibling?.classList.contains('cfg-hint') ? area.nextElementSibling : area;
	after.insertAdjacentElement('afterend', tools);
	tools.insertAdjacentElement('afterend', preview);
	const update = () => {
		const icon = parseIcon(area.value);
		preview.textContent = '';
		if (!icon.paths.length) return;
		preview.appendChild(iconPreview(icon.paths));
		preview.appendChild(
			document.createTextNode(
				icon.paths.length +
					(icon.paths.length === 1 ? ' path' : ' paths') +
					(icon.other ? ` – ${icon.other} other shapes (circle, rect, …) are left out; use path-only icons` : ''),
			),
		);
	};
	area.addEventListener('input', update);
	area.form.addEventListener('reset', () => setTimeout(update));
	area.form.addEventListener('cfg:filled', update);
}

export { iconField, iconPreview };
