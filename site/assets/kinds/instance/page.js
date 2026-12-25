/* openLitfass config: the page of instance.json. */
import { topKeys } from '../../descriptors.js';
import { el } from '../../elements.js';
import {
	autoFill,
	datalist,
	decorate,
	field,
	fields,
	getValue,
	readObject,
	setValue,
	writeObject,
} from '../../formfields.js';
import * as MIGRATIONS from '../../migrations.js';
import { RE } from '../../patterns.js';
import {
	DEFAULT_LANGUAGE,
	INSTANCE,
	INTERFACE_LANGUAGES,
	LANGUAGE_TAG,
	LOG_CLIENT_IP,
	LOG_FORMATS,
	LOG_LEVELS,
	SERVE_LIMITS,
} from './fields.js';
import { schemaProblems, timeZones } from './rules.js';

/* A loaded file may name a language the form does not know. It gets a
   checkbox of its own, so that it is neither lost silently nor stuck. */
function offerLanguages(root, codes) {
	const boxes = fields(root, 'further_languages');
	if (!boxes.length) return;
	const group = boxes[0].closest('fieldset') || boxes[0].form;
	group.querySelectorAll('[data-cfg-extra]').forEach((node) => node.remove());
	const last = boxes.filter((box) => !box.closest('[data-cfg-extra]')).pop();
	let after = last.closest('label') || last;
	codes
		.filter((code) => INTERFACE_LANGUAGES.indexOf(code) < 0)
		.forEach((code) => {
			const box = el('input', { type: 'checkbox', name: last.name, value: code });
			const label = el('label', { 'data-cfg-extra': '' });
			label.append(box, ` ${code}`);
			after.insertAdjacentElement('afterend', label);
			after = label;
		});
}

const spec = {
	file: 'instance.json',
	keys: () => ['schemaVersion'].concat(topKeys(INSTANCE)),
	init: (ctx) => {
		decorate(ctx.main, INSTANCE);
		datalist('cfg-timezones', timeZones());
		const text = field(ctx.main, 'theme_colour');
		if (text) {
			const picker = el('input', {
				type: 'color',
				class: 'cfg-colour',
				'aria-label': 'Pick the theme colour',
				value: '#2f3e4e',
			});
			const sync = () => {
				if (RE.colour.test(text.value) && text.value.length === 7) picker.value = text.value.toLowerCase();
			};
			picker.addEventListener('input', () => {
				text.value = picker.value.toUpperCase();
				ctx.refresh();
			});
			text.addEventListener('input', sync);
			text.form.addEventListener('cfg:filled', sync);
			text.insertAdjacentElement('afterend', picker);
			text.parentNode.insertBefore(el('div', { class: 'cfg-inline' }), text).append(text, picker);
		}
		ctx.schemaVersion = MIGRATIONS.LATEST;
		// the contact follows the base URL until the user types into it
		ctx.auto = autoFill(ctx.main, 'base_url', 'user-agent_contact', () => getValue(ctx.main, 'base_url'));
	},
	build: (ctx) => {
		/** @type {Record<string, any>} */
		const obj = Object.assign(
			ctx.schemaVersion === undefined ? {} : { schemaVersion: ctx.schemaVersion },
			readObject(ctx.main, INSTANCE),
		);
		// the core falls back to baseUrl, so the default is not written
		if (obj.userAgentContact === obj.baseUrl) delete obj.userAgentContact;
		if (obj.logClientIp === 'truncated') delete obj.logClientIp;
		if (obj.logFormat === 'text') delete obj.logFormat;
		if (obj.logLevel === 'info') delete obj.logLevel;
		return obj;
	},
	load: (ctx, obj) => {
		writeObject(ctx.main, INSTANCE, obj);
		ctx.schemaVersion = Object.keys(obj).length ? obj.schemaVersion : MIGRATIONS.LATEST;
		// the core takes these in any case and with spaces
		const languages = (Array.isArray(obj.languages) ? obj.languages : []).map((l) => String(l).trim().toLowerCase());
		offerLanguages(ctx.main, languages);
		setValue(ctx.main, 'further_languages', languages);
		if (!obj.logClientIp) setValue(ctx.main, 'log_client_addresses', 'truncated');
		// the core takes these in any case and with spaces; the selects want them plain
		setValue(ctx.main, 'log_format', typeof obj.logFormat === 'string' ? obj.logFormat.trim().toLowerCase() : 'text');
		setValue(ctx.main, 'log_level', typeof obj.logLevel === 'string' ? obj.logLevel.trim().toLowerCase() : 'info');
		if (!ctx.auto) return;
		const contact = typeof obj.userAgentContact === 'string' ? obj.userAgentContact : '';
		if (contact && contact !== obj.baseUrl) ctx.auto.keep();
		else {
			setValue(ctx.main, 'user-agent_contact', getValue(ctx.main, 'base_url'));
			ctx.auto.reset();
		}
	},
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split in #113
	validate: (obj) => {
		const p = schemaProblems(obj);
		if (!obj.name) p.push('Name is required.');
		if (obj.baseUrl && !RE.url.test(obj.baseUrl)) p.push('Base URL must start with https:// (or http://).');
		if (obj.baseUrl && /\/$/.test(obj.baseUrl)) p.push('Base URL: leave out the trailing slash.');
		const zones = timeZones();
		if (obj.timezone && zones.length && zones.indexOf(obj.timezone) < 0 && obj.timezone !== 'UTC')
			p.push(`Time zone “${obj.timezone}” is not a known IANA time zone.`);
		const language = String(obj.language || DEFAULT_LANGUAGE).trim();
		if (!LANGUAGE_TAG.test(language)) p.push('Language should be a language tag such as en, de or de-AT.');
		if (obj.languages !== undefined) {
			const base = language.split('-')[0].toLowerCase();
			obj.languages.forEach((l, i) => {
				if (INTERFACE_LANGUAGES.indexOf(l) < 0)
					p.push(
						'Further languages: there are no interface texts for “' +
							l +
							'”, only for ' +
							INTERFACE_LANGUAGES.join(' and ') +
							'.',
					);
				else if (obj.languages.indexOf(l) !== i) p.push(`Further languages: “${l}” is listed twice.`);
				if (l === base)
					p.push(
						'Further languages: leave out “' +
							l +
							'”, it is already the language of the site (empty Language means ' +
							DEFAULT_LANGUAGE +
							').',
					);
			});
		}
		if (obj.themeColor && !RE.colour.test(obj.themeColor))
			p.push('Theme colour should be a hex colour such as #17383D.');
		if (obj.shortName && obj.shortName.length > 12)
			p.push('Short name is longer than 12 characters and may be cut off below the app icon.');
		if (obj.issuesUrl && !RE.url.test(obj.issuesUrl)) p.push('Issues URL must be an absolute URL.');
		if (obj.sitemap && !obj.baseUrl) p.push('The sitemap needs the base URL.');
		if (obj.fetchIntervalMinutes !== undefined && !(obj.fetchIntervalMinutes >= 0))
			p.push('Fetch interval must be 0 or more minutes.');
		if (obj.fetchTimeoutMinutes !== undefined && !(obj.fetchTimeoutMinutes >= 1))
			p.push('Fetch timeout must be at least 1 minute.');
		if (obj.maxEventsPerSource !== undefined && !(obj.maxEventsPerSource >= 1))
			p.push('Max events per source must be a whole number of at least 1.');
		if (obj.maxConnections !== undefined && !(obj.maxConnections >= 1))
			p.push('Max connections must be a whole number of at least 1.');
		if (obj.maxConnectionsPerClient !== undefined && !(obj.maxConnectionsPerClient >= 0))
			p.push('Max connections per client must be a whole number of 0 or more.');
		if (obj.httpCacheMaxMB !== undefined && !(obj.httpCacheMaxMB >= 1))
			p.push('HTTP cache size limit must be a whole number of at least 1 MiB.');
		SERVE_LIMITS.forEach((l) => {
			const v = obj[l.key];
			if (v !== undefined && !(Number.isInteger(v) && v >= l.min && v <= l.max))
				p.push(`${l.label} must be a whole number from ${l.min} to ${l.max}.`);
		});
		if (obj.logClientIp !== undefined && LOG_CLIENT_IP.indexOf(obj.logClientIp) < 0)
			p.push('Log client addresses must be truncated, full or off.');
		if (obj.logFormat !== undefined && LOG_FORMATS.indexOf(String(obj.logFormat).trim().toLowerCase()) < 0)
			p.push('Log format must be text or json.');
		if (obj.logLevel !== undefined && LOG_LEVELS.indexOf(String(obj.logLevel).trim().toLowerCase()) < 0)
			p.push('Log level must be debug, info, warn or error.');
		if (obj.userAgentContact && !/^(https?:\/\/|mailto:)[^\s()]+$/i.test(obj.userAgentContact))
			p.push('User-Agent contact must be a URL (https://…) or a mailto: address, without spaces or brackets.');
		return p;
	},
};

export { spec };
