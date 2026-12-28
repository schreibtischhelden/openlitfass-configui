/* model/event.go: the event and the JSON the core writes for it. */

function newEvent() {
	return {
		title: '',
		description: '',
		category: '',
		categories: [],
		date: '',
		startTime: '',
		endTime: '',
		location: { name: '', address: '' },
		price: { free: false, amount: null },
		organizer: '',
		url: '',
		image: '',
		ticketRequired: false,
		registrationRequired: false,
		familyFriendly: false,
		cancelled: false,
		postponed: false,
		soldOut: false,
		place: '',
		sourceId: '',
	};
}

/* the JSON the core writes for an event (model.Event, before writer
   assigns id and source) */
function coreJSON(e) {
	const out = { id: '', title: e.title, description: e.description, category: e.category };
	if (e.categories?.length) out.categories = e.categories.slice();
	out.date = e.date;
	out.startTime = e.startTime;
	out.endTime = e.endTime;
	if (e.assumedDuration) out.assumedDuration = e.assumedDuration;
	out.location = { name: e.location.name };
	if (e.location.address) out.location.address = e.location.address;
	if (e.location.lat !== undefined) {
		out.location.lat = e.location.lat;
		out.location.lng = e.location.lng;
	}
	out.price = { free: e.price.free, amount: e.price.amount };
	if (e.price.advance !== undefined) out.price.advance = e.price.advance;
	if (e.price.door !== undefined) out.price.door = e.price.door;
	if (e.organizer) out.organizer = e.organizer;
	if (e.url) out.url = e.url;
	if (e.image) out.image = e.image;
	out.ticketRequired = e.ticketRequired;
	out.registrationRequired = e.registrationRequired;
	out.familyFriendly = e.familyFriendly;
	out.cancelled = e.cancelled;
	if (e.postponed) out.postponed = true;
	if (e.soldOut) out.soldOut = true;
	if (e.place) out.place = e.place;
	return out;
}

export { coreJSON, newEvent };
