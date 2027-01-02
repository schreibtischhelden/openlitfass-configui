/* openLitfass config: what the core refuses in the map settings of
   instance.json (settings.parseMapTiles, instance.checkMap) beyond the limits
   of the schema. Used by the form and by the check of a loaded instance.
   Pure functions, no DOM. */

/** @typedef {import('../../messages.js').Cause} Cause */

const PLACEHOLDERS = ['{z}', '{x}', '{y}'];
const TILE_PATH = /^(?:[A-Za-z0-9._~:/?&=@+,-]|%[0-9A-Fa-f]{2})*$/;
const HTTPS = /^https:\/\/([^/?]+)/i;

function isAddress(tiles) {
	const plain = PLACEHOLDERS.reduce((text, placeholder) => text.replace(placeholder, '0'), tiles);
	if (!TILE_PATH.test(plain)) return false;
	const host = HTTPS.exec(plain)?.[1];
	if (!host) return !/^(?:\/|[^/?]*:)/.test(plain);
	return !host.includes('@') && URL.canParse(plain);
}

/** @returns {Cause[]} */
function tilesProblems(value) {
	const tiles = typeof value === 'string' ? value.trim() : '';
	if (!tiles) return [];
	if (PLACEHOLDERS.some((placeholder) => tiles.split(placeholder).length !== 2))
		return [{ path: 'mapTiles', code: 'map-placeholders' }];
	return isAddress(tiles) ? [] : [{ path: 'mapTiles', code: 'map-address' }];
}

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/* a side that is not set counts as 0, as in the core */
function areaProblems(area) {
	if (!isObject(area)) return [];
	const { south, west, north, east } = { south: 0, west: 0, north: 0, east: 0, ...area };
	return [
		...(south >= north ? [{ path: 'mapArea.north', code: 'map-north' }] : []),
		...(west >= east ? [{ path: 'mapArea.east', code: 'map-east' }] : []),
	];
}

/**
 * @param {Record<string, any>} file The content of instance.json.
 * @returns {Cause[]}
 */
export function mapProblems({ mapTiles, mapArea, mapMinZoom, mapMaxZoom }) {
	return [
		...tilesProblems(mapTiles),
		...areaProblems(mapArea),
		...(Number.isInteger(mapMinZoom) && Number.isInteger(mapMaxZoom) && mapMinZoom > mapMaxZoom
			? [{ path: 'mapMaxZoom', code: 'map-zoom' }]
			: []),
	];
}
