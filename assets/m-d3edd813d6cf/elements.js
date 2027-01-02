/* openLitfass config: builds DOM elements. */

function el(tag, attrs, children) {
	const node = document.createElement(tag);
	Object.keys(attrs || {}).forEach((key) => {
		if (key === 'text') node.textContent = attrs[key];
		else if (key === 'class') node.className = attrs[key];
		else if (key.startsWith('on')) node.addEventListener(key.slice(2), attrs[key]);
		else node.setAttribute(key, attrs[key]);
	});
	(children || []).forEach((child) =>
		node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child),
	);
	return node;
}

function button(text, onclick, cls) {
	return el('button', { type: 'button', class: cls || 'cfg-button', text: text, onclick: onclick });
}

export { button, el };
