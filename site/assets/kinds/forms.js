/* openLitfass config: the fields each kind of file has a form for.

   Per kind, groups of field descriptors on a page: `prefix` is the JSON
   path the keys are below ("*" for every list entry or map key),
   `mapKeys` are fields that name an entry of a map rather than a key of
   it, `rename` translates a key. tests/fields/fields.js compares this
   with the core's config structs. No DOM. */
import { forms as categories } from './categories/fields.js';
import { forms as holidays } from './holidays/fields.js';
import { forms as inbox } from './inbox/fields.js';
import { forms as instance } from './instance/fields.js';
import { forms as places } from './places/fields.js';
import { forms as source } from './source/forms.js';

const forms = { instance, categories, places, holidays, inbox, source };

export { forms };
