/* An object with fixed keys: a group of fields. */
import { groupFrame } from '../frame.js';
import { intoKey } from '../paths.js';

/** @type {import('../form.js').Factory} */
export function object(field, ctx, scope) {
	const inner = {
		draft: scope.draft,
		// the group shows its problems together with the object it is in
		get revealed() {
			return scope.revealed;
		},
		values: () => keys.get(),
	};
	const keys = ctx.keys(field.fields, [], inner);
	const names = Object.keys(field.fields);
	/* a problem of the group itself, or one of its fields that it says */
	const ofGroup = (item) => !item.rest || (!!item.group && intoKey(item.rest, names)?.rest === '');
	const frame = groupFrame(field, [keys.element], ctx, scope, (items) =>
		items.filter(({ rest }) => rest).map(({ rest }) => keys.find(rest)),
	);
	return {
		...keys,
		element: frame.element,
		set(value) {
			keys.set(value);
			frame.reset();
		},
		show(saved, drafted) {
			keys.show(
				saved.filter((item) => !ofGroup(item)),
				drafted.filter((item) => !ofGroup(item)),
			);
			frame.show(saved.filter(ofGroup), drafted.filter(ofGroup));
		},
		find: (rest, open) => (rest ? keys.find(rest, open) : frame.find()),
	};
}
