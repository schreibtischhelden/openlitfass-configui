/* openLitfass config: the page of instance.json. */
import { topKeys } from '../../descriptors.js';
import { el } from '../../elements.js';
import {
	autoFill,
	datalist,
	decorate,
	field,
	fields,
	getValue,
	readObject,
	setValue,
	writeObject,
} from '../../formfields.js';
import * as MIGRATIONS from '../../migrations.js';
import { RE } from '../../patterns.js';
import { INSTANCE, INTERFACE_LANGUAGES } from './fields.js';
import { instanceProblems, timeZones } from './rules.js';
import { choiceOf, languagesOf, ownContact, withoutDefaults } from './values.js';

/* A loaded file may name a language the form does not know. It gets a
   checkbox of its own, so that it is neither lost silently nor stuck. */
function offerLanguages(root, codes) {
	const boxes = fields(root, 'further_languages');
	if (!boxes.length) return;
	const group = boxes[0].closest('fieldset') || boxes[0].form;
	group.querySelectorAll('[data-cfg-extra]').forEach((node) => node.remove());
	const last = boxes.filter((box) => !box.closest('[data-cfg-extra]')).pop();
	let after = last.closest('label') || last;
	codes
		.filter((code) => INTERFACE_LANGUAGES.indexOf(code) < 0)
		.forEach((code) => {
			const box = el('input', { type: 'checkbox', name: last.name, value: code });
			const label = el('label', { 'data-cfg-extra': '' });
			label.append(box, ` ${code}`);
			after.insertAdjacentElement('afterend', label);
			after = label;
		});
}

/* a colour input next to the text field of the theme colour */
function colourPicker(ctx) {
	const text = field(ctx.main, 'theme_colour');
	if (!text) return;
	const picker = el('input', {
		type: 'color',
		class: 'cfg-colour',
		'aria-label': 'Pick the theme colour',
		value: '#2f3e4e',
	});
	const sync = () => {
		if (RE.colour.test(text.value) && text.value.length === 7) picker.value = text.value.toLowerCase();
	};
	picker.addEventListener('input', () => {
		text.value = picker.value.toUpperCase();
		ctx.refresh();
	});
	text.addEventListener('input', sync);
	text.form.addEventListener('cfg:filled', sync);
	text.insertAdjacentElement('afterend', picker);
	text.parentNode.insertBefore(el('div', { class: 'cfg-inline' }), text).append(text, picker);
}

/* the contact follows the base URL unless the file sets one of its own */
function loadContact(ctx, obj) {
	if (!ctx.auto) return;
	if (ownContact(obj)) {
		ctx.auto.keep();
		return;
	}
	setValue(ctx.main, 'user-agent_contact', getValue(ctx.main, 'base_url'));
	ctx.auto.reset();
}

const spec = {
	file: 'instance.json',
	keys: () => ['schemaVersion'].concat(topKeys(INSTANCE)),
	init: (ctx) => {
		decorate(ctx.main, INSTANCE);
		datalist('cfg-timezones', timeZones());
		colourPicker(ctx);
		ctx.schemaVersion = MIGRATIONS.LATEST;
		// the contact follows the base URL until the user types into it
		ctx.auto = autoFill(ctx.main, 'base_url', 'user-agent_contact', () => getValue(ctx.main, 'base_url'));
	},
	build: (ctx) =>
		withoutDefaults(
			Object.assign(
				ctx.schemaVersion === undefined ? {} : { schemaVersion: ctx.schemaVersion },
				readObject(ctx.main, INSTANCE),
			),
		),
	load: (ctx, obj) => {
		writeObject(ctx.main, INSTANCE, obj);
		ctx.schemaVersion = Object.keys(obj).length ? obj.schemaVersion : MIGRATIONS.LATEST;
		const languages = languagesOf(obj);
		offerLanguages(ctx.main, languages);
		setValue(ctx.main, 'further_languages', languages);
		if (!obj.logClientIp) setValue(ctx.main, 'log_client_addresses', 'truncated');
		// the selects want the choices plain
		setValue(ctx.main, 'log_format', choiceOf(obj.logFormat, 'text'));
		setValue(ctx.main, 'log_level', choiceOf(obj.logLevel, 'info'));
		loadContact(ctx, obj);
	},
	validate: (obj) => instanceProblems(obj),
};

export { spec };
