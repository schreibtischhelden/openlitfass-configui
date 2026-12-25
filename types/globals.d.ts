// biome-ignore-all lint/suspicious/noExplicitAny: foreign globals and test data without declared shapes
/* Globals the scripts use that the DOM types do not know: set by classic
   scripts (the renderer, JSZip) and, for the tests, by the files
   scripts/test.sh writes. Types for tsc only; nothing here is shipped. */

interface Window {
	// markdown-pages.js, the renderer
	MarkdownPages?: any;
	markdownPagesEditor?: any;
	// loaded from assets/lib/ when a ZIP file is needed
	JSZip?: any;
	// test data
	CHECKS?: any;
	COMPOSE_FILES?: Record<string, string>;
	COMPOSE_INPUTS?: any;
	COMPOSE_PIN?: { version: string; digest: string };
	COMPOSE_VARIABLES?: any;
	CONFIG_PAGES?: Record<string, string>;
	CORECHECK_CASES?: any[];
	DOCS_PAGES?: Record<string, string>;
	CORE_EXAMPLES?: Record<string, any>;
	CORE_FIELDS?: Record<string, string[]>;
	CORE_MIN_SCHEMA_VERSION?: string;
	CORE_PRESETS?: Record<string, any>;
	CORE_SCHEMA?: Record<string, any>;
	CONFIG_STYLES: string;
	CORE_STYLES?: string;
	CORE_TOKENS?: string;
	INSTANCE_LANGUAGES?: any;
	INSTANCE_LIMITS?: any[];
	MIGRATION_CASES?: any[];
	PARITY_CASES?: any[];
	PARITY_EXPECTED?: any;
}

interface DocumentEventMap {
	'mdp:rendered': CustomEvent<{ region: string }>;
}

interface JSON {
	// newer than the target of the site; used only where it exists
	rawJSON?(text: string): unknown;
	// the reviver's third argument with the source text, where the browser passes it
	parse(text: string, reviver: (key: string, value: any, context?: { source?: string }) => any): any;
}
