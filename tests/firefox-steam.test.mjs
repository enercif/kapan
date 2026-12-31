import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = (name) =>
	readFileSync(new URL('../apps/extension/' + name, import.meta.url), 'utf8');
const origin = 'https://store.steampowered.com';
const visible = { getClientRects: () => [1] };
test('Steam search filters and deduplicates App IDs', async () => {
	let collect;
	const row = (pathname, textContent, host = origin) => ({
		pathname,
		origin: host,
		querySelectorAll: () => [{ textContent }],
		querySelector: () => null
	});
	runInNewContext(source('steam.js'), {
		location: { origin, pathname: '/search/' },
		browser: {
			runtime: {
				sendMessage: (n) => assert.equal(n, 1),
				onMessage: { addListener: (fn) => (collect = fn) }
			}
		},
		document: {
			querySelector: () => null,
			querySelectorAll: () => [
				row('/app/1/a', '-100%'),
				row('/app/1/b', '−100 %'),
				row('/app/2/', '-80%'),
				row('/app/3/', '-100%', 'https://example.com')
			]
		},
		MutationObserver: class {
			observe() {}
		}
	});
	assert.deepEqual([...(await collect('collect')).paths], ['/app/1']);
});

test('Steam queue skips owned, DLC, paid and free-to-play, verifies without a second click', async () => {
	const listeners = [],
		timers = new Map(),
		clicks = [];
	let url;
	const browser = {
		runtime: {
			getURL: (name) => 'moz-extension://test/' + name,
			onMessage: { addListener: (fn) => listeners.push(fn) }
		},
		tabs: {
			onRemoved: { addListener() {} },
			create(data) {
				url = data.url;
				return { id: 5 };
			},
			update(id, data) {
				url = data.url;
				return { id };
			}
		}
	};
	runInNewContext(source('badge.js'), {
		browser,
		URL,
		setTimeout(fn, ms) {
			timers.set(ms, fn);
			return ms;
		},
		clearTimeout(ms) {
			timers.delete(ms);
		}
	});
	const popup = (msg) => listeners[1](msg, { url: browser.runtime.getURL('popup.html') });
	await popup({ steam: true, paths: ['/app/1', '/app/2', '/app/3', '/app/4', '/app/5', '/app/6'] });
	async function visit(
		id,
		{
			owned = [],
			base = false,
			discount = '-100%',
			label = 'Add to Account',
			confirmed = false
		} = {}
	) {
		assert.equal(url, origin + '/app/' + id + '/');
		const sender = { url, tab: { id: 5 }, frameId: 0 };
		const el = {
			...visible,
			innerText: label,
			click() {
				clicks.push(id);
			}
		};
		const box = {
			...visible,
			querySelectorAll: (s) => (s === '.discount_pct' ? [{ textContent: discount }] : [el])
		};
		let poll;
		runInNewContext(source('steam.js'), {
			location: new URL(url),
			browser: { runtime: { sendMessage: (msg) => listeners[1](msg, sender) } },
			document: {
				querySelector(s) {
					if (s.includes('#account_pulldown')) return visible;
					if (s.includes('dlc_bubble') && base) return { href: origin + '/app/999/' };
					if (s === '.game_area_already_owned' && confirmed) return visible;
				},
				querySelectorAll: (s) => (s === '.game_area_purchase_game' ? [box] : [el])
			},
			fetch: async (address, options) => ({
				ok:
					address.startsWith(origin + '/dynamicstore/userdata/?t=') &&
					options.credentials === 'include',
				json: async () => ({ rgOwnedApps: owned })
			}),
			setTimeout(fn) {
				poll = fn;
			}
		});
		await poll();
	}
	await visit(1, { owned: [1] });
	await visit(2, { base: true });
	await visit(3, { discount: '-50%' });
	await visit(4, { label: 'Play Game' });
	await visit(5, { label: 'Zum Account hinzufügen' });
	await timers.get(2000)();
	await visit(5, { confirmed: true });
	await visit(6);
	await timers.get(2000)();
	await visit(6);
	await timers.get(6000)();
	await timers.get(6000)();
	assert.deepEqual(clicks, [5, 6]);
	assert.deepEqual(
		[...(await popup('status')).history],
		[
			'1 – Bereits in der Bibliothek',
			'2 – Basisspiel fehlt',
			'3 – Kein eindeutiges Gratisangebot',
			'4 – Free-to-play übersprungen',
			'5 – Eingelöst',
			'6 – Besitz nicht bestätigt'
		]
	);
});
