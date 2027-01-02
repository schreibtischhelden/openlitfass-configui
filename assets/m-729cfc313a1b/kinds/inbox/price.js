/* openLitfass config: the price of an inbox event: free, paid with up to
   three amounts, or unknown. */
import { el } from '../../elements.js';
import { choiceLabel, problemText } from '../../form/wording.js';

const CHOICES = ['free', 'paid', 'unknown'];
const AMOUNTS = ['amount', 'advance', 'door'];

/* which choice a price of a file is; an event without one is unknown */
export function priceChoice(price) {
	if (price?.free === true) return 'free';
	return AMOUNTS.some((key) => typeof price?.[key] === 'number') ? 'paid' : 'unknown';
}

/** @type {import('../../form/form.js').WidgetFactory} */
export function priceWidget({ price: field }, { make }) {
	const amounts = AMOUNTS.map((key) => ({ key, control: make(field.fields[key]) }));
	const amountsBox = el(
		'div',
		{ class: 'cfg-fields' },
		amounts.map(({ control }) => control.element),
	);
	const radios = CHOICES.map((value) => {
		const input = /** @type {HTMLInputElement} */ (el('input', { type: 'radio', name: field.path, value }));
		return { input, label: el('label', {}, [input, choiceLabel(field, value)]) };
	});
	const choices = el(
		'div',
		{ class: 'cfg-choices' },
		radios.map(({ label }) => label),
	);
	let given;
	let shown = 'unknown';

	const chosen = () => radios.find(({ input }) => input.checked)?.input.value ?? 'unknown';
	const typed = () =>
		amounts.map(({ key, control }) => [key, control.get()]).filter(([, value]) => value !== undefined);
	const showAmounts = () => {
		amountsBox.hidden = chosen() !== 'paid';
	};
	const isUntouched = () =>
		chosen() === shown && (shown !== 'paid' || amounts.every(({ key, control }) => control.get() === given?.[key]));
	const read = () => {
		if (isUntouched()) return given;
		if (chosen() === 'free') return { free: true };
		return { free: false, ...(chosen() === 'paid' ? Object.fromEntries(typed()) : {}) };
	};
	const amountAt = (rest) => amounts.find(({ key }) => rest === `${field.path}.${key}`)?.control.find('') ?? null;

	choices.addEventListener('change', showAmounts);
	const set = (/** @type {{ price?: any }} */ { price }) => {
		given = price;
		shown = priceChoice(price);
		for (const { input } of radios) input.checked = input.value === shown;
		for (const { key, control } of amounts) control.set(price?.[key]);
		showAmounts();
	};
	set({});
	return {
		element: el('div', {}, [choices, amountsBox]),
		get: () => ({ price: read() }),
		set,
		show(items) {
			for (const { key, control } of amounts) {
				const isWrong = items.some(({ rest }) => rest === `${field.path}.${key}`);
				control.find('')?.setAttribute('aria-invalid', String(isWrong));
			}
		},
		find: (rest) => amountAt(rest) ?? radios.find(({ input }) => input.checked).input,
		broken() {
			if (chosen() !== 'paid') return [];
			const wrong = amounts.flatMap(({ key, control }) =>
				control.broken().map((item) => ({ ...item, rest: `${field.path}.${key}` })),
			);
			if (wrong.length || typed().length) return wrong;
			// the file cannot tell this from an unknown price
			return [{ rest: `${field.path}.amount`, text: problemText(field, 'required'), blocks: true }];
		},
	};
}
