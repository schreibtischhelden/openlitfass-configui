/* openLitfass config: the start page: unloading the instance, asked in a
   dialog. */
import { button, el } from '../elements.js';
import * as WS from '../workspace.js';
import { forgetBindings } from './loading.js';

function unload(ws, name) {
	WS.clear();
	forgetBindings(ws);
	ws.status.textContent = `“${name}” was unloaded from this browser.`;
	ws.render();
}

/* asks first; the dialog returns the focus to its opener */
function askUnload(ws, opener) {
	const name = WS.instanceName();
	const count = WS.paths().length;
	const dialog = el('dialog', { class: 'cfg-dialog', 'aria-labelledby': 'cfg-unload-head' });
	const cancel = button('Cancel', () => dialog.close());
	cancel.setAttribute('autofocus', '');
	dialog.append(
		el('h2', { id: 'cfg-unload-head', text: `Unload “${name}”?` }),
		el('p', {
			text: `${count === 1 ? 'Its file leaves' : `Its ${count} files leave`} this browser. Changes you have not downloaded are lost.`,
		}),
		el('p', { class: 'cfg-actions' }, [
			cancel,
			button('Unload', () => dialog.close('unload'), 'cfg-button cfg-destructive'),
		]),
	);
	dialog.addEventListener('close', () => {
		dialog.remove();
		if (dialog.returnValue !== 'unload') {
			opener.focus();
			return;
		}
		unload(ws, name);
		// the opener is gone: go on with loading
		ws.content.querySelector('button')?.focus();
	});
	ws.box.append(dialog);
	dialog.showModal();
}

export { askUnload };
