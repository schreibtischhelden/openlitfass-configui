/* textclean/text.go: plain text and safe links from what a source sends. */
import { unescapeHTML } from '../html.js';
import { matchString, mustRegexp, replaceAll } from '../regexp/regexp.js';
import { fields, GO_SPACE_RUN, trimSet, trimSpace, utf8Length } from '../strings.js';

const MAX_DESCRIPTION_RUNES = 1200;
let TEXT_RE = null;

function textRegexps() {
	if (!TEXT_RE) {
		TEXT_RE = {
			blockEnd: mustRegexp('(?i)<\\s*(/p|/div|/li|/h[1-6]|/tr|/ul|/ol|/blockquote)\\s*>'),
			lineBreak: mustRegexp('(?i)<\\s*br\\s*/?\\s*>'),
			looksHTML: mustRegexp('(?i)<\\s*/?\\s*(p|br|div|li|ul|ol|h[1-6]|strong|em|b|i|a|span|tr|td|blockquote)\\b[^>]*>'),
			tag: mustRegexp('<[^>]*>'),
			spaces: mustRegexp('[ \\t\\f\\v\\x{00A0}]+'),
			blankLines: mustRegexp('\\n\\s*\\n\\s*\\n+'),
			placeholder: mustRegexp('\\{([^{}]+)\\}'),
			emptySep: mustRegexp('\\s*,(\\s*,)+'),
			multiSpace: mustRegexp('\\s{2,}'),
			germanMonth: mustRegexp(
				'(?i)\\b(januar|jänner|jan|februar|feb|märz|maerz|mär|mrz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\\b\\.?',
			),
		};
	}
	return TEXT_RE;
}

function stripInvisible(s) {
	// biome-ignore lint/suspicious/noMisleadingCharacterClass: the joiners are removed one by one, on purpose
	return s.replace(/[\u00ad\u200b\u200c\u200d\u2060\ufeff]/g, '');
}

function cleanText(s) {
	if (s === '') return s;
	const R = textRegexps();
	s = replaceAll(R.tag, s, ' ');
	s = unescapeHTML(s);
	s = stripInvisible(s);
	s = replaceAll(R.spaces, s, ' ');
	return trimSpace(fields(s).join(' '));
}

function truncateRunes(s, limit) {
	const runes = Array.from(s);
	if (runes.length <= limit) return s;
	let cut = runes.slice(0, limit).join('');
	const idx = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'));
	if (idx >= 0 && utf8Length(cut.slice(0, idx)) > Math.floor(limit / 2)) cut = cut.slice(0, idx);
	return `${trimSet(cut, ' \n,;:.-–', false, true)} …`;
}

function cleanMultiline(s) {
	if (s === '') return s;
	const R = textRegexps();
	s = s.split('\r\n').join('\n');
	if (matchString(R.looksHTML, s)) {
		s = s.split('\n').join(' ');
		s = replaceAll(R.blockEnd, s, '\n\n');
		s = replaceAll(R.lineBreak, s, '\n');
	}
	s = replaceAll(R.tag, s, ' ');
	s = unescapeHTML(s);
	s = stripInvisible(s);
	s = replaceAll(R.spaces, s, ' ');
	s = s.split('\n').map(trimSpace).join('\n');
	s = replaceAll(R.blankLines, s, '\n\n');
	s = trimSpace(s);
	return truncateRunes(s, MAX_DESCRIPTION_RUNES);
}

const BAD_ESCAPE = /%(?![0-9a-fA-F]{2})/;

// the host part of a URL as Go's url.Parse accepts it: an optional
// numeric port, no ASCII character that would need escaping
function validHost(host) {
	if (host[0] === '[') {
		const end = host.lastIndexOf(']');
		if (end < 0 || !/^(:\d*)?$/.test(host.slice(end + 1))) return false;
	} else {
		const colon = host.lastIndexOf(':');
		if (colon >= 0 && !/^:\d*$/.test(host.slice(colon))) return false;
	}
	return !/[\0-\x7f]/.test(host.replace(/[A-Za-z0-9\-._~!$&'()*+,;=:[\]<>"]|%25|%[89a-fA-F][0-9a-fA-F]/g, ''));
}

/* textclean.SafeURL: the value, trimmed, if it is an absolute http or
   https URL with a host and without userinfo, or a mailto address where
   allowed; else ''. Follows what Go's url.Parse rejects closely, not in
   every detail. */
function safeURL(raw, allowMailto) {
	const s = trimSpace(raw);
	if (s === '' || GO_SPACE_RUN.test(s) || /\p{Cc}/u.test(s)) return '';
	const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/.exec(s);
	if (!m) return '';
	const scheme = m[1].toLowerCase();
	let rest = m[2];
	const hash = rest.indexOf('#');
	if (hash >= 0) {
		if (BAD_ESCAPE.test(rest.slice(hash + 1))) return '';
		rest = rest.slice(0, hash);
	}
	const query = rest.indexOf('?');
	if (query >= 0) rest = rest.slice(0, query);
	if (scheme === 'mailto') return allowMailto && rest !== '' && rest[0] !== '/' ? s : '';
	if ((scheme !== 'http' && scheme !== 'https') || !rest.startsWith('//')) return '';
	const slash = rest.indexOf('/', 2);
	const authority = slash < 0 ? rest.slice(2) : rest.slice(2, slash);
	if (slash >= 0 && BAD_ESCAPE.test(rest.slice(slash))) return '';
	// Credentials in a link would be published with the event (core #132).
	if (authority.includes('@')) return '';
	return authority !== '' && validHost(authority) ? s : '';
}

export { cleanMultiline, cleanText, safeURL, textRegexps };
