(() => {
	const normalize = (value) => value.trim().replace(/\s+/g, ' ').toLowerCase();
	let path;
	const send = (action, title) => browser.runtime.sendMessage({ action, title, path });
	const zero = /^(?:(?:€|\$|eur|usd)\s*)?0[.,]00(?:\s*(?:€|\$|eur|usd))?$/;

	function freeOrder(text, title, action) {
		const lines = text.split('\n').map(normalize).filter(Boolean);
		if (!title || !lines.includes(title)) return false;
		const totals = lines.filter((line) => /^(total|gesamt|gesamtbetrag|gesamtsumme)\b/.test(line));
		if (!totals.length && /^(add to library|zur bibliothek hinzufügen)$/.test(action)) {
			// Epic's single-game checkout places the price directly under the title.
			const index = lines.indexOf(title);
			const price = lines[index + 1] || '';
			const prices = lines.filter((line) => /\d[.,]\d{2}|[€$]|\b(?:eur|usd)\b/.test(line));
			return (
				index === lines.lastIndexOf(title) &&
				prices.length === 1 &&
				zero.test(price) &&
				/[€$]|eur|usd/.test(price) &&
				/^(this is free\. add it to your library to get started\.|dies ist kostenlos\..*bibliothek.*)$/.test(
					lines[index + 2] || ''
				)
			);
		}
		if (totals.length !== 1) return false;
		const amount =
			totals[0].replace(/^(total|gesamt|gesamtbetrag|gesamtsumme)\b\s*:?\s*/, '') ||
			lines[lines.indexOf(totals[0]) + 1];
		return zero.test(amount);
	}

	function withdrawalDialog(button) {
		if (!button?.isConnected || !/^(i accept|ich akzeptiere)$/.test(normalize(button.innerText)))
			return false;
		const dialog = button.closest('[role="dialog"], [role="alertdialog"], dialog') || document.body;
		const text = normalize(dialog.innerText);
		return (
			(text.includes('right of withdrawal information') &&
				text.includes('immediate delivery') &&
				text.includes('14-day cancellation right')) ||
			(/(widerrufsbelehrung|informationen zum widerrufsrecht)/.test(text) &&
				text.includes('sofortig') &&
				text.includes('14-tägig'))
		);
	}

	async function tick() {
		const state = await send('state');
		if (!state) return;
		const visible = [...document.querySelectorAll('button, [role="button"], a[href]')].filter(
			(b) => b.getClientRects().length
		);
		const buttons = visible.filter(
			(b) => b.tagName !== 'A' && !b.disabled && b.getAttribute('aria-disabled') !== 'true'
		);
		const find = (pattern) => buttons.find((b) => pattern.test(normalize(b.innerText)));
		const purchase = document.querySelector('[data-testid="purchase-cta-button"]');
		const controls =
			purchase && purchase.getClientRects().length
				? visible.filter((b) => b === purchase || purchase.contains(b))
				: visible;
		const owned = controls.some((b) =>
			/^(in (?:your )?library|owned|already owned|in (?:der |deiner |meiner )?bibliothek|(?:bereits )?im besitz)$/.test(
				normalize(b.innerText)
			)
		);
		const order = find(
			/^(add to library|zur bibliothek hinzufügen|place order|bestellung aufgeben)$/
		);
		const candidates = controls.filter(
			(b) =>
				buttons.includes(b) && /^(get|holen|abrufen|kostenlos holen)$/.test(normalize(b.innerText))
		);
		const get = candidates.length === 1 && candidates[0];
		const proceed = find(/^(continue|weiter)$/);
		const accept = find(/^(i accept|ich akzeptiere)$/);
		const title = normalize(document.querySelector('h1')?.innerText || '');
		const verified = () => {
			const scope =
				order.closest('[role="dialog"]') ||
				(window === window.top && order.closest('form')) ||
				document.body;
			return freeOrder(scope.innerText, state.title, normalize(order.innerText));
		};
		if (state.phase === 'ordered' && withdrawalDialog(accept)) {
			if (state.canAccept && (await send('accept')) && withdrawalDialog(accept)) accept.click();
		} else if (owned && !get && window === window.top && state.phase !== 'checkout') {
			await send('owned');
		} else if (state.phase === 'product' && !owned && get && title && window === window.top) {
			if (await send('get', title)) get.click();
		} else if (state.phase === 'checkout' && order) {
			if (verified() && (await send('order')) && order.isConnected && verified()) order.click();
		} else if (
			state.phase === 'checkout' &&
			!state.continued &&
			proceed &&
			proceed.closest('[role="dialog"]') &&
			!document.querySelector('input[type="checkbox"]')
		) {
			if (await send('continue')) proceed.click();
		} else if (
			state.phase === 'ordered' &&
			/^(final step|letzter schritt|thank you for your purchase!?|vielen dank für deinen kauf!?|order confirmed|bestellung bestätigt)$/im.test(
				document.body.innerText
			)
		) {
			await send('confirmed');
		}
		setTimeout(tick, 600);
	}
	send('init').then((active) => {
		if (active) {
			path = active;
			tick();
		}
	});
})();
