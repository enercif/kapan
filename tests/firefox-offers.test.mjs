import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('badge counts distinct local product links and refreshes on changes', () => {
	const origin = 'https://store.epicgames.com';
	const links = [
		{ origin, pathname: '/en-US/p/a', textContent: '-100%' },
		{ origin, pathname: '/en-US/p/a', textContent: '−100 %' },
		{ origin, pathname: '/p/b', textContent: '-50%' },
		{ origin: 'https://example.org', pathname: '/p/c', textContent: '-100%' }
	];
	const messages = [];
	let update;
	runInNewContext(readFileSync(new URL('../apps/extension/offers.js', import.meta.url), 'utf8'), {
		location: { origin },
		document: { querySelectorAll: () => links },
		browser: { runtime: { sendMessage: (n) => messages.push(n) } },
		MutationObserver: class {
			constructor(fn) {
				update = fn;
			}
			observe() {}
		},
		clearTimeout() {},
		setTimeout(fn) {
			fn();
		}
	});
	update();
	links[2].textContent = '−100%';
	update();
	links.length = 0;
	update();
	assert.deepEqual(messages, [1, 2, 0]);
});
