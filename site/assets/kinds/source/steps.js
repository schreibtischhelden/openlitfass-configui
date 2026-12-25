/* openLitfass config: the source page: the editors of the steps and of
   the variables a step collects. */
import { el } from '../../elements.js';
import { datalist, field, formOf, getValue, setValue } from '../../formfields.js';
import { listEditor } from '../../listeditor.js';
import { ordered } from '../../objects.js';
import { short } from '../../strings.js';
import { COLLECT, COLLECT_ORDER, STEP, STEP_ORDER } from './requestfields.js';
import { collectMap, collectRules, stepProblems } from './requests.js';

/* offers the variables of the steps, and the built-in "months", wherever a
   variable is named */
function offerVariables(ctx) {
	const names = ctx.steps.items().reduce((all, step) => all.concat(Object.keys(step.collect || {})), ['months']);
	datalist(
		'cfg-step-variables',
		names.filter((name, i) => names.indexOf(name) === i),
	);
}

/* shows only the fields of a variable that the step's type reads */
function showRuleFields(stepForm, ruleForm) {
	const json = getValue(stepForm, 'step_type') === 'json';
	[
		['variable_selector', json],
		['variable_attribute', json],
		['variable_path', !json],
	].forEach((pair) => {
		const input = field(ruleForm, pair[0]);
		[input, input.labels[0], document.getElementById(input.getAttribute('aria-describedby'))].forEach((node) => {
			if (node) node.hidden = pair[1];
		});
	});
}

/* the variables of the step being written */
function collectEditor(ctx) {
	return listEditor(ctx, {
		anchor: 'variable_name',
		descs: COLLECT,
		key: 'name',
		empty: 'No variables yet. A step needs at least one.',
		columns: [
			{ label: 'Variable', render: (r) => el('code', { text: r.name }) },
			{
				label: 'Rule',
				render: (r) =>
					COLLECT_ORDER.filter((k) => r[k] !== undefined)
						.map((k) => `${k}: ${r[k]}`)
						.join(' · '),
			},
		],
		check: (r) =>
			/^\w+$/.test(r.name || '') && r.name !== 'months'
				? ''
				: 'Use letters, digits and “_” for the name; “months” is built in.',
		onChange: () => {
			ctx.stepDirty = true;
		},
	});
}

/* a step as the file holds it: the form's entry with the variables of the
   nested editor */
function finishStep(ctx, stepForm, item, previous) {
	// "html" is the default: written only if the step said so
	if (!('type' in previous) && item.type === 'html') delete item.type;
	if (!item.type && previous.type && !getValue(stepForm, 'step_type')) item.type = previous.type;
	item.collect = collectMap(ctx.collect.items());
	return ordered(item, STEP_ORDER);
}

function stepEditor(ctx, stepForm, showFields) {
	const fill = (rules) => {
		ctx.collect.set(rules);
		ctx.stepDirty = false;
	};
	return listEditor(ctx, {
		anchor: 'step_url',
		descs: STEP,
		key: null,
		label: (s) => `${s.type || 'html'} step ${short(s.url, 60)}`,
		empty: 'No steps: the source fetches its URL directly.',
		columns: [
			{ label: 'Type', render: (s) => s.type || 'html' },
			{ label: 'URL', render: (s) => el('span', { class: 'cfg-wrap', text: s.url || '' }) },
			{ label: 'Variables', render: (s) => Object.keys(s.collect || {}).join(', ') },
		],
		finish: (item, previous) => finishStep(ctx, stepForm, item, previous),
		check: (step) =>
			stepProblems(step)
				.map((p) => p.charAt(0).toUpperCase() + p.slice(1))
				.join(' '),
		onEdit: (step) => {
			if (!step.type) setValue(stepForm, 'step_type', 'html');
			fill(collectRules(step.collect));
			showFields();
		},
		onReset: () => {
			fill([]);
			setTimeout(showFields);
		},
		onChange: () => offerVariables(ctx),
	});
}

/* the form of the variables is a sibling of the step's form, not a child,
   so the step's buttons, message and list move below it */
function moveBelowRules(stepForm, ruleForm) {
	const submit = stepForm.querySelector('button[type="submit"]');
	const cancel = submit.nextElementSibling;
	const message = stepForm.querySelector('.cfg-message');
	const list = stepForm.nextElementSibling;
	submit.setAttribute('form', stepForm.id);
	submit.className = 'cfg-button cfg-primary';
	const actions = el('p', { class: 'cfg-actions' }, [submit, cancel]);
	ruleForm.nextElementSibling.after(actions, message, list);
}

/* the list editor of the steps with a nested one for the variables of the
   step being written */
function stepEditors(ctx) {
	const stepForm = formOf(ctx.main, 'step_url');
	const ruleForm = formOf(ctx.main, 'variable_name');
	if (!stepForm || !ruleForm) return;
	const showFields = () => showRuleFields(stepForm, ruleForm);
	ctx.collect = collectEditor(ctx);
	ctx.steps = stepEditor(ctx, stepForm, showFields);
	moveBelowRules(stepForm, ruleForm);
	field(stepForm, 'step_type').addEventListener('change', showFields);
	showFields();
	offerVariables(ctx);
}

export { stepEditors };
