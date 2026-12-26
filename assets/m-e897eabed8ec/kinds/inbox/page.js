/* openLitfass config: the page of inbox/<name>.json: what the form built
   from the schema cannot know about an event. */
import { schemaPage } from '../../form/page.js';
import { autoFill, getValue } from '../../formfields.js';
import { knownCategories, knownDayLists, knownPlaces } from '../../instancerefs.js';
import { fileStem, slug } from '../../strings.js';
import { priceWidget } from './price.js';
import { inboxRules } from './rules.js';

const setFileName = (ctx, name) => {
	ctx.form.setExtras({ file_name: name });
	if (name) ctx.auto.keep();
	else ctx.auto.reset();
};

const spec = schemaPage({
	kind: 'inbox',
	folder: 'inbox/',
	file: (_obj, ctx) => `${fileStem(ctx.form.extras().file_name) || 'event'}.json`,
	rules: (file, extras) =>
		inboxRules(file, extras, { dayLists: knownDayLists(), categories: knownCategories(), places: knownPlaces() }),
	widgets: { price: priceWidget },
	extras: { file_name: { section: 'file', control: 'text', required: true, pattern: '[A-Za-z0-9_.-]+' } },
	// date and title make the file name until the user types one
	ready(ctx) {
		ctx.auto = autoFill(ctx.main, 'title', 'file_name', () =>
			slug([getValue(ctx.main, 'date'), getValue(ctx.main, 'title')].filter(Boolean).join(' ')),
		);
	},
	meta: (ctx) => ({ file: ctx.form.extras().file_name }),
	restore(ctx, meta) {
		if (meta.file) setFileName(ctx, meta.file);
	},
	imported: (ctx, name) => setFileName(ctx, fileStem(name)),
	cleared: (ctx) => setFileName(ctx, ''),
});

export { spec };
