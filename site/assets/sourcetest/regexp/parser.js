/* The state of one translation from Go's regexp syntax: the pattern read so
   far, the JavaScript text written for it and the open groups. */
import { RegexError } from './error.js';

function newParser(src) {
	const chars = Array.from(src);
	return {
		src: src,
		chars: chars,
		n: chars.length,
		i: 0,
		out: '',
		groups: 0,
		names: {},
		globalFlags: { i: false, m: false },
		stack: [{ flags: { i: false, m: false, s: false, U: false }, wraps: [] }],
		canRepeat: false, // the last item can take a repetition operator
		repeated: false, // the last item is a repetition
	};
}

/* the innermost open group */
const top = (p) => p.stack[p.stack.length - 1];

/* what Go rejects as well */
const goErr = (p, msg) => new RegexError('go', `error parsing regexp: ${msg} in \`${p.src}\``);

export { goErr, newParser, top };
