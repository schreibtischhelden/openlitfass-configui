/* A minimal test harness for run.html: test(name, fn) registers a test,
   eq(actual, expected) compares by canonical JSON. */
(function () {
	'use strict';

	const tests = [];

	function canonical(v) {
		if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
		if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
		return JSON.stringify(v === undefined ? null : v);
	}

	class Failure extends Error {}

	window.T = {
		tests: tests,
		canonical: canonical,
		Failure: Failure,
		test: (name, fn) => tests.push({ name: name, fn: fn }),
		eq: (actual, expected, what) => {
			if (canonical(actual) !== canonical(expected)) {
				throw new Failure((what ? what + ': ' : '') + 'got ' + canonical(actual) + ', want ' + canonical(expected));
			}
		},
		ok: (cond, what) => {
			if (!cond) throw new Failure(what || 'condition is false');
		},
	};
})();
