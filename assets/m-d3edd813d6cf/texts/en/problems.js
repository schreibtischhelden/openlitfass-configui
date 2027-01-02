/* English texts of the problems that the checks of a loaded instance and the
   rules of the forms report, by their code (assets/messages.js). Causes the
   form finds by the schema alone have their texts in form.js and in the files
   of the kinds. {label} is the label of the field. */

/** @type {import('../t.js').Texts} */
export const problems = {
	'problem.unknown':
		'Remove “{name}” from the file in a text editor, then load the file again: openLitfass does not know this field.',
	'problem.unknown.near':
		'Rename “{name}” to “{near}” in the file with a text editor, then load the file again: openLitfass does not know “{name}”.',
	'problem.format-invalid': 'Enter “schemaVersion” in the file as a version such as “{latest}”.',
	'problem.language-none': 'Clear “{value}” in “{label}”: there are interface texts only for {known}.',
	'problem.language-twice': 'Enter “{value}” only once in “{label}”.',
	'problem.language-base':
		'Clear “{value}” in “{label}”: it is already the “Language” of the site (empty means {byDefault}).',
	'problem.timezone': 'Choose a “{label}” from the list: “{value}” is none of them.',
	'problem.map-placeholders': 'Enter “{label}” with {z}, {x} and {y} once each, such as tiles/{z}/{x}/{y}.webp.',
	'problem.map-address':
		'Enter “{label}” as an https:// address or as a path within the site that starts without a slash.',
	'problem.map-area-incomplete': 'Enter all four sides of the area, or clear them all.',
	'problem.map-north': 'Enter a “{label}” greater than “South”.',
	'problem.map-east': 'Enter an “{label}” greater than “West”.',
	'problem.map-zoom': 'Enter a “{label}” that is not below the lowest one.',

	'problem.fallback-unknown': 'Choose one of the categories as “{label}”: “{value}” is none of them.',
	'problem.group-self': 'Choose another category as “{label}”, or leave it empty.',
	'problem.group-unknown': 'Choose a category from the list as “{label}”: “{value}” is none of them.',
	'problem.group-nested': 'Choose another “{label}”: “{value}” is in a group itself, and groups are one level deep.',

	'problem.place-type': 'Choose one of the place types as “{label}”: “{value}” is none of them.',
	'problem.hours': 'Correct “{label}”: {reason}.',
	'problem.hours-holidays': 'Enter “Public holidays” below: “{label}” uses PH.',
	'problem.ref-blank': 'Remove the empty entries of “{label}” and the spaces around the others.',
	'problem.ref-own': 'Remove the ID of the place from “{label}”.',
	'problem.ref-taken': 'Remove “{value}” from “{label}”: it leads to “{id}” already.',
	'problem.origin-detail': 'Choose another “Detail”, or remove this source: “{value}” cannot have one.',
	'problem.origin-empty': 'Enter “{detail}” above, or remove its source.',
	'problem.checked-date': 'Enter “{label}” as a date, YYYY-MM-DD.',
	'problem.checked-future': 'Enter a day for “{label}” that is not in the future.',
	'problem.holidays-broken': 'Correct holidays.json first: “{label}” cannot be read from it.',
	'problem.holidays-unknown': 'Choose a day list of holidays.json as “{label}”: “{value}” is none of them.',

	'problem.preset-unknown': 'Choose another “{label}”: the core of this config UI has none named “{value}”.',
	'problem.preset-param': 'Clear “{value}”: the preset has no such parameter.',
	'problem.preset-required': 'Enter “{name}”.',
	'problem.language': 'Choose a language from the list: “{value}” is none.',
	'problem.language-own': 'Remove “{value}” from the other languages: it is already the “Language” of the source.',
	'problem.translations-type': 'Remove “{label}”: another openLitfass instance has its events in one language only.',
	'problem.params-preset': 'Remove “{label}”: the source has no preset.',
	'problem.area-incomplete': 'Enter latitude, longitude and radius, or clear all three.',
	'problem.radius': 'Enter an “{label}” greater than 0.',
	'problem.auth-secret':
		'Remove this now, it looks like a password or token: enter only the name of the environment variable, for example OL_AUTH_VERANSTALTER. Source files are public.',
	'problem.auth-name':
		'Enter a “{label}” that starts with OL_AUTH_ followed by A–Z, 0–9 or _, for example OL_AUTH_VERANSTALTER.',
	'problem.auth-https':
		'Enter a “URL” that starts with https://, or clear “{label}”: credentials are only sent over https.',
	'problem.translation-https': 'Enter a “{label}” that starts with https://: credentials are only sent over https.',

	'problem.date-or-repeat': 'Enter “Date”, or fill in “Recurring event”.',
	'problem.weekday': 'Choose “{label}” from the list: “{value}” is none of them.',
	'problem.repeat-empty': 'Choose “Weekdays” or enter “Additional dates”.',
	'problem.from-missing': 'Enter “From”: the weekdays need a start.',
	'problem.season-until': 'Enter “Until”: a season (MM-DD) needs an end.',
	'problem.season-form': 'Enter “From” and “Until” in the same form: both as dates, or both as month and day.',

	'problem.day-entry':
		'Correct “{label}”: “{value}” is neither a day (YYYY-MM-DD, MM-DD, *-DD, easter±N) nor a list in holidays.json.',
	'problem.list-name': 'The name “{value}” looks like a day; pick another name.',
	'problem.list-self': 'Remove “{value}” from this list: a list cannot contain itself.',
	'problem.list-cycle': 'Remove one of these names from its list, because the lists include each other: {chain}.',

	'problem.category-unknown': 'Choose a category of categories.json as “{label}”, or add “{value}” to it.',
	'problem.categories-unchecked':
		'Load your instance on the start page, or fill in categories.json first, so that the categories can be checked.',
	'problem.place-unknown': 'Choose an id or ref of places.json as “{label}”, or add “{value}” to it.',
};
