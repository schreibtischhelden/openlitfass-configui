/* sources/generic_rss.go: the items of an RSS feed. */
import { equalFold, trimSpace } from '../strings.js';
import { SourceError } from './source.js';

function rssItems(body) {
	const decl = /^\s*<\?xml[^>]*\bencoding\s*=\s*["']([^"']+)["']/.exec(body);
	if (decl && !equalFold(decl[1], 'utf-8'))
		throw new SourceError(
			'parse rss: xml: encoding “' +
				decl[1] +
				'” declared but Decoder.CharsetReader is nil (the core reads only UTF-8 feeds).',
		);
	const doc = new DOMParser().parseFromString(body, 'application/xml');
	const error = doc.getElementsByTagName('parsererror')[0];
	if (error) throw new SourceError(`parse rss: ${trimSpace(error.textContent).split('\n')[0]}`);
	const items = [];
	const children = (n, name) =>
		Array.prototype.filter.call(n.childNodes, (c) => c.nodeType === 1 && (!name || c.localName === name));
	children(doc.documentElement, 'channel').forEach((channel) => {
		children(channel, 'item').forEach((raw) => {
			const item = {};
			const put = (key, v) => {
				if (!(key in item)) item[key] = v;
				else if (Array.isArray(item[key])) item[key].push(v);
				else item[key] = [item[key], v];
			};
			children(raw).forEach((f) => {
				const key = f.localName.toLowerCase();
				let text = '';
				f.childNodes.forEach((c) => {
					if (c.nodeType === 3 || c.nodeType === 4) text += c.data;
				});
				put(key, text);
				Array.prototype.forEach.call(f.attributes, (a) => put(`${key}@${a.localName.toLowerCase()}`, a.value));
			});
			items.push(item);
		});
	});
	return items;
}

export { rssItems };
