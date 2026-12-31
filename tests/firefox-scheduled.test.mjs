import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const script = (name) =>
	readFileSync(new URL('../apps/extension/' + name, import.meta.url), 'utf8');

async function simulate(store, mode, paths, signedIn = true) {
	const steam = store === 'steam';
	const urls = [],
		listeners = [];
	let report, windowState;
	const tabs = {
		onRemoved: { addListener() {} },
		get: async () => ({ status: 'complete' }),
		sendMessage: async () => ({ steam, ready: true, signedIn, paths }),
		async create({ url }) {
			urls.push(url);
			if (urls.length === 2)
				setImmediate(() =>
					listeners[1]({ action: 'owned', path: paths[0] }, { url, frameId: 0, tab: { id: 2 } })
				);
			return { id: urls.length, windowId: 42 };
		}
	};
	const context = {
		task: { store, mode, callback: 'http://127.0.0.1/test' },
		URL,
		browser: {
			tabs,
			windows: {
				getAll: async () => [],
				async update(id, { state }) {
					windowState = [id, state];
				}
			},
			runtime: {
				getURL: (name) => 'moz-extension://local/' + name,
				onMessage: { addListener: (fn) => listeners.push(fn) }
			}
		},
		setTimeout(fn, ms) {
			if (ms === 1000) queueMicrotask(fn);
		},
		clearTimeout() {},
		fetch: async (url, request) => {
			assert.equal(url, context.task.callback);
			report = JSON.parse(request.body);
			return { ok: true };
		}
	};
	runInNewContext(script('badge.js'), context);
	await runInNewContext(script('scheduled.js'), context);
	assert.deepEqual(windowState, [42, 'fullscreen']);
	return { urls, report };
}
for (const store of ['steam', 'epic']) {
	const steam = store === 'steam';
	const path = steam ? '/app/10' : '/de/p/a';
	test(
		store + ' background run uses the matching store and returns structured history',
		async () => {
			const { urls, report } = await simulate(store, 'redeem', [path, path]);
			assert.equal(urls.length, 2);
			assert.equal(
				new URL(urls[0]).hostname,
				steam ? 'store.steampowered.com' : 'store.epicgames.com'
			);
			assert.equal(new URL(urls[1]).pathname, steam ? path + '/' : path);
			assert.equal(report.processedGames[0].status, 'already_in_library');
			assert.equal(report.foundLinks.length, 1);
		}
	);
	test(store + ' login, empty list and expired session never open a product', async () => {
		assert.equal((await simulate(store, 'login', [path])).urls.length, 1);
		assert.deepEqual((await simulate(store, 'redeem', [])).report, {
			foundLinks: [],
			processedGames: []
		});
		const expired = await simulate(store, 'redeem', [path], false);
		assert.equal(expired.urls.length, 1);
		assert.match(expired.report.error, /log in/);
	});
}
