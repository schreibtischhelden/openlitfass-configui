/* openLitfass config: places.json: the fields the forms have, by JSON key.
   No DOM. */
/** @import { Field } from '../../descriptors.js' */

const PLACE_TYPE = [
	{
		name: 'type_name',
		key: 'name',
		placeholder: 'Park',
		hint: 'The order of the types is the order of the type chips.',
	},
	{
		name: 'type_icon',
		key: 'icon',
		type: 'icon',
		placeholder: '<svg …>…</svg>  or  path data, one per line',
		hint: 'As for categories: path data per line or a pasted <svg>.',
	},
];
/** @type {Field[]} */
const PLACE_DETAILS = [
	{
		name: 'id',
		key: 'id',
		placeholder: 'theater-im-delphi',
		attrs: { pattern: '[a-z0-9]+(-[a-z0-9]+)*' },
		hint: 'Lower-case letters, digits and hyphens; part of the URL. Filled in from the name.',
	},
	{ name: 'place_name', key: 'name', placeholder: 'Theater im Delphi' },
	{ name: 'type', key: 'type', datalist: 'cfg-place-types', hint: 'One of the types above.' },
	{ name: 'description', key: 'description' },
	{ name: 'address', key: 'address', placeholder: 'Gustav-Adolf-Straße 2, 13086 Berlin' },
	{
		name: 'latitude',
		key: 'lat',
		type: 'number',
		placeholder: '52.5519',
		attrs: { step: 'any', min: '-90', max: '90' },
	},
	{
		name: 'longitude',
		key: 'lon',
		type: 'number',
		placeholder: '13.4312',
		attrs: { step: 'any', min: '-180', max: '180' },
		hint: 'Coordinates for the map link and the map snippet.',
	},
	{ name: 'website', key: 'url', placeholder: 'https://example.org' },
	{ name: 'opening_hours', key: 'openingHours', placeholder: 'Mo–Fr 9–16 Uhr' },
	{ name: 'season', key: 'season', placeholder: 'April bis Oktober' },
	{
		name: 'hours_osm',
		key: 'hours',
		placeholder: 'Mo-Fr 10:00-18:00; Sa 10:00-14:00; PH off',
		hint: 'Opening hours in OpenStreetMap syntax: weekdays (Mo-Fr, Sa,Su, PH), times (09:00-18:00), seasons (Apr-Sep …) and exceptions (Dec 24-26 off), rules separated by “;”. The place page shows them as a week with “open now”. The core checks them when it builds the site; see Places in the docs. The free-text fields above stay as notes.',
	},
	{
		name: 'match_terms',
		key: 'match',
		type: 'list',
		placeholder: 'Delphi, Theater im Delphi',
		hint: 'Comma-separated terms that link events by their location. Default: the name.',
	},
	{
		name: 'refs',
		key: 'refs',
		type: 'list',
		placeholder: 'osm:way/123456',
		hint: 'Comma-separated identifiers in other directories; must be unique.',
	},
];
/* origin: where a detail comes from, per JSON key (core places/origin.go) */
const ORIGIN_DETAILS = [
	{ key: 'address', field: 'address', label: 'Address' },
	{ key: 'description', field: 'description', label: 'Description' },
	{ key: 'hours', field: 'hours_osm', label: 'Hours OSM' },
	{ key: 'openingHours', field: 'opening_hours', label: 'Opening hours' },
	{ key: 'season', field: 'season', label: 'Season' },
	{ key: 'url', field: 'website', label: 'Website' },
];
/* per detail: its source, the link of the source and the day it was checked */
const ORIGIN_FIELDS = ORIGIN_DETAILS.flatMap((d, i) => [
	{
		name: `${d.field}_source`,
		key: `origin.${d.key}.name`,
		placeholder: 'OpenStreetMap',
		hint: i
			? ''
			: 'Where the detail comes from; shown under it on the place page as “Quelle: …”. Fill in only for details that have a value.',
	},
	{
		name: `${d.field}_source_link`,
		key: `origin.${d.key}.url`,
		placeholder: 'https://www.openstreetmap.org/way/123456',
	},
	{
		name: `${d.field}_checked`,
		key: `origin.${d.key}.checked`,
		hint: i ? '' : 'The day the detail was last compared with the source (“geprüft am …”); not in the future.',
	},
]);
/** @type {Field[]} */
const PLACE = PLACE_DETAILS.concat(ORIGIN_FIELDS, {
	name: 'unconfirmed',
	type: 'flags',
	flags: Object.fromEntries(ORIGIN_DETAILS.map((d) => [d.label, `origin.${d.key}.unconfirmed`])),
	hint: 'Marks the detail “Unbestätigt” on the place page; needs a source for it.',
});

const PLACES_TOP = [
	{
		name: 'public_holidays',
		key: 'publicHolidays',
		placeholder: 'feiertage',
		hint: 'The day list in holidays.json that PH in the hours stands for. Needed as soon as a place uses PH.',
	},
];

/* the groups of fields of this kind of file, for assets/kinds/forms.js */
const forms = [
	{ page: 'places', descs: PLACES_TOP },
	{ page: 'places', prefix: 'types.*.', descs: PLACE_TYPE },
	{ page: 'places', prefix: 'places.*.', descs: PLACE },
];

export { forms, ORIGIN_DETAILS, PLACE, PLACE_TYPE, PLACES_TOP };
