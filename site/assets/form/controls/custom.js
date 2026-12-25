/* A widget the page registers by name. Keys of one object that name the same
   widget share it: it reads and writes an object with these keys. */
import { groupFrame } from '../frame.js';

/**
 * @param {Record<string, import('../../schema/resolve.js').Field>} fields The keys of the widget; the first one
 *   gives the label and the hint.
 * @param {import('../form.js').Context} ctx
 * @param {import('../form.js').Scope} scope
 * @returns {import('../form.js').Control}
 */
export function custom(fields, ctx, scope) {
	const [first] = Object.values(fields);
	const make = ctx.widgets[first.widget];
	if (!make) throw new Error(`${first.path}: the page registers no widget “${first.widget}”`);
	const widget = make(fields, { changed: ctx.changed, values: scope.values, make: (field) => ctx.make(field, scope) });
	const frame = groupFrame(first, [widget.element], ctx, scope);
	return {
		...widget,
		element: frame.element,
		set(values) {
			widget.set(values || {});
			frame.reset();
		},
		show(saved, drafted) {
			frame.show(saved, drafted);
			widget.show?.(scope.draft ? drafted : saved);
		},
		find: (rest, open) => widget.find?.(rest, open) || frame.find(),
	};
}
