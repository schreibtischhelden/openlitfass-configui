/* openLitfass config: hands a file to the browser as a download. */
import { el } from './elements.js';
import { slug } from './strings.js';
import * as WS from './workspace.js';

function downloadBlob(blob, name) {
	const url = URL.createObjectURL(blob);
	const link = el('a', { href: url, download: name });
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadZip(status) {
	const name = slug(WS.instanceName()) || 'instance';
	WS.zip().then(
		(blob) => {
			downloadBlob(blob, `${name}-config.zip`);
			status.textContent = `Downloaded ${name}-config.zip with ${WS.paths().length} files.`;
		},
		(e) => {
			status.textContent = e.message;
		},
	);
}

export { downloadBlob, downloadZip };
