/* The fields of the page Colours and logo (docs/schema.md, "Kinds without a
   file of the core"): one per colour role of themetokens.js, which stays the
   source of the roles, their defaults and their contrast pairs. A role has a
   colour for each mode; the page registers the widget for the two. */
import { MODES, ROLES } from '../../themetokens.js';

const roles = ROLES.flatMap(({ id, items }) => items.map(({ token }) => ({ section: id, token })));

/* the two colours share their labels in all roles */
const modes = Object.fromEntries(MODES.map((mode) => [mode, { control: /** @type {const} */ ('colour') }]));

/** @type {import('../resolve.js').Additions} */
const additions = {
	sections: ROLES.map(({ id }) => ({ id, open: true })),
	fields: Object.fromEntries(
		// a widget of its own for each: keys that name the same one share it
		roles.map(({ section, token }) => [
			token,
			{ section, control: 'custom', widget: token, text: 'theme.mode', fields: modes },
		]),
	),
};

const colours = { o: Object.fromEntries(MODES.map((mode) => [mode, 's'])) };
const node = { o: Object.fromEntries(roles.map(({ token }) => [token, colours])) };

export const theme = { node, additions };
