/* The controls by the names the schema uses. `custom` is not one of them: it
   takes the widgets of the page (keys.js). */
import { checkbox } from './controls/checkbox.js';
import { choices } from './controls/choices.js';
import { colour } from './controls/colour.js';
import { hours } from './controls/hours.js';
import { icon } from './controls/icon.js';
import { lines } from './controls/lines.js';
import { list } from './controls/list.js';
import { map } from './controls/map.js';
import { members } from './controls/members.js';
import { number } from './controls/number.js';
import { object } from './controls/object.js';
import { select } from './controls/select.js';
import { text } from './controls/text.js';
import { textarea } from './controls/textarea.js';

/** @type {Record<string, import('./form.js').Factory>} */
export const CONTROLS = {
	checkbox,
	choices,
	colour,
	hours,
	icon,
	lines,
	list,
	map,
	members,
	number,
	object,
	select,
	text,
	textarea,
};
