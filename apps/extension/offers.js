let previous;
let timer;
function discounted(link) {
	const discount = /[-−]\s*100\s*%/;
	if (discount.test(link.textContent)) return true;
	// Epic renders the price beside the title link. Stay within a single game card.
	for (let card = link.parentElement; card && card !== document.body; card = card.parentElement) {
		const products = card.querySelectorAll('a[href*="/p/"]');
		if ([...products].some((other) => other.pathname !== link.pathname)) break;
		if (discount.test(card.innerText)) return true;
		if (card.matches('li, article')) break;
	}
	return false;
}
function collect() {
	const games = new Set();
	for (const link of document.querySelectorAll('a[href]')) {
		if (
			link.origin === location.origin &&
			/^\/(?:[\w-]+\/)?p\/[\w-]+\/?$/.test(link.pathname) &&
			discounted(link)
		) {
			games.add(link.pathname.replace(/\/$/, ''));
		}
	}
	return [...games];
}
browser.runtime.onMessage?.addListener((message) => {
	if (message === 'scheduled-collect') {
		const ready = !!document.querySelector('a[href*="/p/"]');
		const signedIn =
			!!document.querySelector('a[href*="/wishlist"]') ||
			/(^|\n)(wunschliste|wishlist)(\n|$)/i.test(document.body.innerText);
		return Promise.resolve({ ready, signedIn, paths: collect() });
	}
	if (message === 'collect' && /^\/(?:[\w-]+\/)?browse\/?$/.test(location.pathname))
		return Promise.resolve(collect());
});
function refresh() {
	const games = new Set(collect());
	if (previous !== games.size) {
		previous = games.size;
		browser.runtime.sendMessage(previous);
	}
}
new MutationObserver(() => {
	clearTimeout(timer);
	timer = setTimeout(refresh, 300);
}).observe(document.body, {
	subtree: true,
	childList: true,
	characterData: true,
	attributes: true,
	attributeFilter: ['href']
});
refresh();
