/* sources/source.go: the error of a source and relative links. */

class SourceError extends Error {}

function resolveURL(v, base) {
	if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v) || !base) return v;
	try {
		return new URL(v, base).href;
	} catch {
		return v;
	}
}

export { resolveURL, SourceError };
