/* openLitfass config: test mode for sources. Runs a source configuration
   against a pasted sample of what the source's URL returns (an HTML page, a
   JSON response, an RSS feed or an iCalendar file) and reports what
   itemSelector, extract, the paths, the mapping and the filters make of it.
   Nothing is fetched.

   The core does this in Go (internal/htmlsel, internal/mapping,
   internal/sources: generic_html.go, generic_json.go, generic_rss.go,
   ical.go, filter.go). This file re-implements those rules, including the
   parts where Go and JavaScript differ: RE2 regex syntax, Go time layouts,
   Go's number formatting and HTML entity decoding. tests/ checks it against
   the core's Go code (scripts/test.sh). Not re-implemented: the expansion
   of iCalendar RRULEs (only the first date is shown), the split of a mapped
   event over several days into its opening days (only the first day is
   shown), opening_hours and the requests of "steps" and "forEach".

   Needs a browser DOM (DOMParser). */

/* The entry of the test mode: what the rest of the site and the tests use.
   The modules in sourcetest/ are named after the Go packages and files of
   the core they mirror. */
import { expandPreset } from './sourcetest/config/presets.js';
import { formatFloat } from './sourcetest/fmt.js';
import { unescapeHTML } from './sourcetest/html.js';
import { parseSelector } from './sourcetest/htmlsel/htmlsel.js';
import { parseDateRange } from './sourcetest/mapping/daterange.js';
import { parseJSONKeepNumbers } from './sourcetest/mapping/jsonutil.js';
import { getBool, getFloat, getString } from './sourcetest/mapping/path.js';
import {
	germanMonthsToEnglish,
	inferYear,
	regexValue,
	renderTemplate,
	resolveCoords,
} from './sourcetest/mapping/rules.js';
import { coreJSON } from './sourcetest/model/event.js';
import { goRegexp } from './sourcetest/regexp/regexp.js';
import { run } from './sourcetest/run.js';
import { parseGeo } from './sourcetest/sources/ical.js';
import { goParseFloat } from './sourcetest/strconv.js';
import { cleanMultiline, cleanText, safeURL } from './sourcetest/textclean/text.js';
import { parseLayout } from './sourcetest/time/format.js';
import { localParts, toInstant, wallToInstant } from './sourcetest/time/zone.js';

// exposed for the tests
const internals = {
	goRegexp: goRegexp,
	regexValue: regexValue,
	parseLayout: parseLayout,
	toInstant: toInstant,
	localParts: localParts,
	inferYear: inferYear,
	formatFloat: formatFloat,
	cleanText: cleanText,
	cleanMultiline: cleanMultiline,
	unescapeHTML: unescapeHTML,
	parseSelector: parseSelector,
	parseDateRange: parseDateRange,
	renderTemplate: renderTemplate,
	germanMonthsToEnglish: germanMonthsToEnglish,
	wallToInstant: wallToInstant,
	parseJSONKeepNumbers: parseJSONKeepNumbers,
	getString: getString,
	getFloat: getFloat,
	getBool: getBool,
	safeURL: safeURL,
	goParseFloat: goParseFloat,
	parseGeo: parseGeo,
	resolveCoords: resolveCoords,
};

export { coreJSON, expandPreset, internals, run };
