/* English texts every form built from the schema shares; see docs/schema.md. */

/** @type {import('../t.js').Texts} */
export const form = {
	'form.required': '(required)',
	'form.example': 'Example: {example}',
	'form.default': 'Default: {value}.',
	'form.env': 'Can be overridden on the server with {name}.',
	'form.on': 'on',
	'form.off': 'off',
	'form.yes': 'yes',
	'form.choose': 'Choose …',
	'form.unset': 'Not set',
	'form.unset.default': 'Default ({value})',
	'form.pick': 'Pick a colour for “{label}”',
	'form.entry': 'Entry {number}',
	'form.leftOut': '“{path}” of the loaded file is left out: it does not apply to the other settings of this file.',

	'form.list.add': 'Add entry',
	'form.list.empty': 'No entries yet.',
	'form.list.open': 'Add or cancel the entry you have started first.',
	'form.list.notSaved': 'Not saved yet: correct the marked fields first.',
	'form.map.name': 'Name',

	'form.error.required': 'Fill in “{label}”.',
	'form.error.unique': 'There is already an entry “{value}”.',
	'form.error.number': 'Enter “{label}” as a number.',
	'form.error.integer': 'Enter “{label}” as a whole number.',
	'form.error.integers': 'Enter whole numbers for “{label}”, one per line.',
	'form.error.range': 'Enter a number from {min} to {max} for “{label}”.',
	'form.error.min': 'Enter a number of at least {min} for “{label}”.',
	'form.error.max': 'Enter a number of at most {max} for “{label}”.',
	'form.error.maxLength': 'Shorten “{label}” to at most {max} characters.',
	'form.error.pattern': 'Check “{label}”: it does not have the expected form.',
	'form.error.choice': 'Choose one of the listed values for “{label}”; the file has “{value}”.',
};
