import UI from './ui.js';

const isDesktop = () => document.activeElement?.matches('#noVNC_container canvas');
let pending;
function cancelPaste() {
	clearTimeout(pending);
}
window.addEventListener('blur', cancelPaste);
document.addEventListener('pointerdown', cancelPaste, true);
document.addEventListener('keydown', cancelPaste, true);

// Let the browser produce a native paste event instead of forwarding V to X11.
document.addEventListener(
	'keydown',
	(event) => {
		if (
			!isDesktop() ||
			!(event.ctrlKey || event.metaKey) ||
			event.altKey ||
			event.key.toLowerCase() !== 'v'
		)
			return;
		event.stopPropagation();
		// noVNC maps Command to Alt or Super. Release it before sending Ctrl+V.
		if (event.metaKey) {
			for (const code of ['MetaLeft', 'MetaRight']) {
				event.target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Meta', code }));
			}
		}
	},
	true
);

document.addEventListener(
	'paste',
	(event) => {
		if (!isDesktop() || !UI.rfb || UI.rfb.viewOnly) return;
		event.preventDefault();
		const text = event.clipboardData?.getData('text/plain');
		if (!text) return;
		// Avoid silently truncating Unicode when the server only supports classic RFB.
		const rfb = UI.rfb;
		if (!rfb._clipboardServerCapabilitiesFormats?.[1] && /[^\u0000-\u00ff]/u.test(text)) {
			UI.showStatus('This connection only supports Latin-1 clipboard text.', 'warn', 5000);
			return;
		}
		cancelPaste();
		const focused = () => UI.rfb === rfb && document.hasFocus() && isDesktop();
		// x11vnc creates its X selection window several seconds after connecting.
		const wait = Math.max(0, 11000 - performance.now());
		if (wait) UI.showStatus('Starting clipboard… Keep the field focused to paste.', 'normal', wait);
		pending = setTimeout(() => {
			if (!focused()) return;
			rfb.clipboardPasteFrom(text);
			// Use right Control so releasing the local left Control cannot interrupt the chord.
			pending = setTimeout(() => {
				if (!focused()) return;
				rfb.sendKey(0xffe4, 'ControlRight', true);
				rfb.sendKey(0x76, 'KeyV');
				rfb.sendKey(0xffe4, 'ControlRight', false);
			}, 150);
		}, wait);
	},
	true
);
