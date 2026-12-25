/* Why a Go regexp can't be used in the test mode. */

class RegexError extends Error {
	/* kind "go": Go rejects the pattern as well; "js": Go accepts it, but
	   the test mode can't evaluate it */
	constructor(kind, message) {
		super(message);
		this.kind = kind;
	}
}

export { RegexError };
