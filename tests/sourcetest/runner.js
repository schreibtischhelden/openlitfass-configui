/* Runs the unit tests and, with the data scripts/test.sh writes to out/,
   the parity tests: every case of cases.json through the test mode,
   compared with what the core's Go code made of it. The result goes to
   <pre id="log"> and to data-result on <body> ("pass" or "fail"). */
import * as ST from '../../site/assets/sourcetest.js';
import * as T from './harness.js';
import './mapping.js';
import './regexp.js';
import './time.js';
import './text.js';
import './sources.js';
import './run.js';
import '../instance/unit.js';
import './requests.js';
import '../migrations/unit.js';
import '../migrations/choice.js';
import '../compose/unit.js';
import '../corecheck/unit.js';
import '../schema/unit.js';
import '../docs/unit.js';
import '../schema/values.js';
import '../schema/versions.js';
import '../workspace/unit.js';
import '../theme/theme.js';
import '../form/unit.js';
import '../form/controls.js';
import '../form/form.js';
import '../forms/output.js';
import '../forms/unit.js';
import '../kinds/inbox.js';
import '../kinds/source.js';
import '../kinds/unit.js';
import '../pages/unit.js';
import '../result/unit.js';
import '../tokens/tokens.js';
import '../tree/unit.js';

const lines = [];
let failed = 0;
let passed = 0;

function report(ok, name, detail) {
	if (ok) passed++;
	else failed++;
	lines.push((ok ? 'ok   ' : 'FAIL ') + name + (detail ? `\n     ${detail.split('\n').join('\n     ')}` : ''));
}

// one after the other: some share the loaded instance
for (const t of T.tests) {
	try {
		await t.fn();
		report(true, t.name);
	} catch (e) {
		report(false, t.name, e instanceof T.Failure ? e.message : String(e?.stack || e));
	}
}

const wantParity = /[?&]parity=1/.test(window.location.search);
const cases = window.PARITY_CASES;
const expected = window.PARITY_EXPECTED;
if (cases && expected) {
	const byName = {};
	expected.forEach((r) => {
		byName[r.name] = r;
	});
	const window_ = { from: Date.UTC(2000, 0, 1), to: Date.UTC(2100, 0, 1) };
	const mapped = (rows) => rows.map((r) => ({ sourceId: r.event.sourceId, event: ST.coreJSON(r.event) }));
	const kept = (rows) =>
		rows.filter((r) => !r.dropped).map((r) => ({ sourceId: r.kept.sourceId, event: ST.coreJSON(r.kept) }));
	cases.forEach((c) => {
		const name = `parity: ${c.name}`;
		const want = byName[c.name];
		if (!want) {
			report(false, name, 'no result from the core');
			return;
		}
		let got;
		try {
			const cfg = Object.assign({ url: 'https://example.test/' }, c.config);
			got = ST.run(cfg, c.sample, { tz: c.timezone || undefined, window: window_ });
		} catch (e) {
			report(false, name, String(e?.stack || e));
			return;
		}
		const problems = [];
		if (!!want.error !== !!got.error) {
			problems.push(`error: core “${want.error || ''}”, test mode “${got.error || ''}”`);
		}
		if (!want.error && !got.error) {
			[
				['events', mapped(got.rows), want.events || []],
				['after filters', kept(got.rows), want.filtered || []],
			].forEach(([what, g, w]) => {
				if (g.length !== w.length) problems.push(`${what}: ${g.length} events, the core has ${w.length}`);
				for (let k = 0; k < Math.max(g.length, w.length); k++) {
					if (T.canonical(g[k]) !== T.canonical(w[k])) {
						problems.push(`${what} #${k}:\n  test mode ${JSON.stringify(g[k])}\n  core      ${JSON.stringify(w[k])}`);
					}
				}
			});
		}
		report(!problems.length, name, problems.join('\n'));
	});
} else if (wantParity) {
	report(false, 'parity', 'out/cases.js or out/expected.js missing');
} else {
	lines.push('(parity tests skipped: run scripts/test.sh with an openlitfass checkout)');
}

lines.push('');
lines.push(`${failed ? 'FAIL' : 'PASS'}: ${passed} passed, ${failed} failed`);
document.getElementById('log').textContent = lines.join('\n');
document.body.setAttribute('data-result', failed ? 'fail' : 'pass');
document.title = failed ? 'FAIL' : 'PASS';
