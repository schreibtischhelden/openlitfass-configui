/* The names of the widgets each page registers, for the completeness test. */
import { spec as categories } from '../../site/assets/kinds/categories/page.js';
import { spec as holidays } from '../../site/assets/kinds/holidays/page.js';
import { spec as inbox } from '../../site/assets/kinds/inbox/page.js';
import { spec as instance } from '../../site/assets/kinds/instance/page.js';
import { spec as places } from '../../site/assets/kinds/places/page.js';
import { spec as source } from '../../site/assets/kinds/source/page.js';

const SPECS = { categories, holidays, inbox, instance, places, source };

/** @param {string} kind @returns {Set<string>} */
export const widgetsOf = (kind) => new Set(SPECS[kind]?.widgets || []);
