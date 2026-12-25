/* The kinds whose page has a form but no file of the core: nothing is
   generated for them, so `node` is written by hand like the additions
   (docs/schema.md, "Kinds without a file of the core"). */
import { compose } from './fields/compose.js';
import { legal } from './fields/legal.js';
import { theme } from './fields/theme.js';
import { resolve } from './resolve.js';

/** @type {Record<string, { node: import('./resolve.js').CoreNode, additions: import('./resolve.js').Additions }>} */
export const PAGE_KINDS = { compose, legal, theme };

/** @param {string} kind A key of PAGE_KINDS. */
export const pageSchema = (kind) => resolve(kind, PAGE_KINDS[kind].node, PAGE_KINDS[kind].additions);
