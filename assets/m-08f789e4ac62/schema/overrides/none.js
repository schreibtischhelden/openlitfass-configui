/* What differs in the hand-written additions for the format "none" (instances
   up to 0.15.x): per kind, the keys of the file and the properties to replace
   (docs/schema.md). Keys that format does not have need nothing here. */

/** @type {Record<string, Record<string, import('../resolve.js').Entry>>} */
export const overrides = {
	instance: {
		// “en” from 0.16.0, see migrations.js
		language: { default: 'de' },
	},
};
