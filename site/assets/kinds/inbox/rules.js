/* openLitfass config: inbox/<name>.json: what the form reports about a
   file. No DOM. */

/* the venue's coordinates: both or neither, within the range of the globe */
function coordinateProblems(location) {
	const { lat, lng } = location || {};
	if (lat === undefined && lng === undefined) return [];
	if (lat === undefined || lng === undefined) return ['Location: give both latitude and longitude, or neither.'];
	if (Math.abs(lat) > 90 || Math.abs(lng) > 180)
		return ['Location: latitude must be between -90 and 90, longitude between -180 and 180.'];
	return [];
}

export { coordinateProblems };
