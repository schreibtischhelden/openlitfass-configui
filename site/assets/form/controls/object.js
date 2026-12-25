/* An object with fixed keys: a group of fields. */
import { groupFrame } from '../frame.js';

const own = (items) => items.filter(({ rest }) => rest === '');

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
	const frame = groupFrame(field, [keys.element], ctx, scope);
	return {
		...keys,
		element: frame.element,
		set(value) {
			keys.set(value);
			frame.reset();
		},
		show(saved, drafted) {
			frame.show(own(saved), own(drafted));
			keys.show(saved, drafted);
		},
		find: (rest, open) => (rest ? keys.find(rest, open) : frame.find()),
	};
}
