/* openLitfass config: the patterns several kinds of file check values
   against. No DOM. */

const RE = {
	date: /^\d{4}-\d{2}-\d{2}$/,
	monthDay: /^\d{2}-\d{2}$/,
	time: /^([01]\d|2[0-3]):[0-5]\d$/,
	colour: /^#([0-9a-f]{3}|[0-9a-f]{6})$/i,
	id: /^[a-z0-9]+(-[a-z0-9]+)*$/,
	url: /^https?:\/\/\S+$/i,
};

export { RE };
