/* openLitfass config: the page of instance.json: what the form built from the
   schema cannot know about it. */
import { schemaPage } from '../../form/page.js';
import * as MIGRATIONS from '../../migrations.js';
import * as WS from '../../workspace.js';
import { contactWidget } from './contact.js';
import { instanceRules } from './rules.js';

/* a new file gets the current format; a loaded one keeps what it says,
   because only the migration on the start page changes the rest of the
   instance to match */
const formatOf = (loaded) => (Object.keys(loaded || {}).length ? {} : { schemaVersion: MIGRATIONS.LATEST });

const spec = schemaPage({
	kind: 'instance',
	rules: (file, extras) => instanceRules(file, extras, { schema: WS.schema().id }),
	widgets: { contact: contactWidget },
	fixed: formatOf,
});

export { spec };
