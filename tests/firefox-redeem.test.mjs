import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = (name) =>
	readFileSync(new URL('../apps/extension/' + name, import.meta.url), 'utf8');
const flush = () => new Promise((resolve) => setImmediate(resolve));

test('only the requested free game is ordered, then skip owned games', async () => {
	const listeners = [];
	const urls = [];
	const browser = {
		runtime: {
			getURL: (name) => 'moz-extension://test/' + name,
			onMessage: { addListener: (fn) => listeners.push(fn) }
		},
		tabs: {
			onRemoved: { addListener() {} },
			create({ url }) {
				urls.push(url);
				return { id: 5 };
			},
			update(id, { url }) {
				urls.push(url);
				return { id };
			}
		}
	};
	runInNewContext(source('badge.js'), { browser, URL, setTimeout: () => 1, clearTimeout() {} });
	const popup = (message) => listeners[1](message, { url: browser.runtime.getURL('popup.html') });
	await popup({ paths: ['/de/p/a', '/de/p/b', '/de/p/b'] });
	const clicks = [];
	let poll;
	const button = {
		getAttribute: () => null,
		innerText: 'Holen',
		getClientRects: () => [1],
		closest: () => null,
		isConnected: true,
		click() {
			clicks.push(this.innerText);
		}
	};
	const body = { innerText: '' };
	async function load() {
		const sender = { tab: { id: 5 }, frameId: 0, url: urls.at(-1) };
		const window = {};
		window.top = window;
		runInNewContext(source('redeem.js'), {
			window,
			document: {
				body,
				querySelectorAll: () => [button],
				querySelector: (selector) => (selector === 'h1' ? { innerText: 'Game A' } : null)
			},
			browser: { runtime: { sendMessage: async (msg) => listeners[1](msg, sender) } },
			setTimeout(fn) {
				poll = fn;
			}
		});
		await flush();
	}
	await load();
	button.innerText = 'Zur Bibliothek hinzufügen';
	for (const text of [
		'Game A\nGesamt 9,99 €',
		'Game B\nTotal $0.00',
		'Game A',
		'Game A\nTotal 0.00\nTotal 1.00'
	]) {
		body.innerText = text;
		await poll();
	}
	assert.deepEqual(clicks, ['Holen']);
	body.innerText = 'Game A\nGesamtbetrag\n0,00 €';
	await poll();
	await poll();
	assert.deepEqual(clicks, ['Holen', 'Zur Bibliothek hinzufügen']);
	body.innerText = 'Bestellung bestätigt';
	await poll();
	assert.deepEqual(urls, [
		'https://store.epicgames.com/de/p/a',
		'https://store.epicgames.com/de/p/b'
	]);
	button.innerText = 'In Library';
	button.disabled = true;
	await load();
	const result = await popup('status');
	assert.equal(result.path, undefined);
	assert.deepEqual([...result.history], ['a – Eingelöst', 'b – Bereits in der Bibliothek']);
	await popup({ paths: ['/p/a', '/de/p/a', '/p/b'] });
	urls[urls.length - 1] = 'https://store.epicgames.com/de/p/a/';
	button.innerText = 'In deiner Bibliothek';
	await load();
	assert.equal(urls.at(-1), 'https://store.epicgames.com/p/b');
	assert.equal((await popup('status')).total, 2);
	button.disabled = false;
	button.innerText = 'Get';
	await load();
	assert.equal((await popup('status')).phase, 'checkout');
	assert.deepEqual(clicks, ['Holen', 'Zur Bibliothek hinzufügen', 'Get']);
	button.innerText = 'Add to library';
	const hint = 'This is free. Add it to your library to get started.';
	for (const text of [
		'Game A\n€9.99',
		'Game B\n€0.00',
		'Game A\n€0.00\nFee €3.00',
		'Total €5.00\nGame A\n€0.00'
	]) {
		body.innerText = text + '\n' + hint;
		await poll();
	}
	assert.equal(clicks.length, 3);
	body.innerText = 'Checkout\nGame A\n€0.00\n' + hint + '\nAdd to library';
	await poll();
	await poll();
	assert.equal(clicks.length, 4);
	assert.equal(clicks.at(-1), 'Add to library');
	const checkout = body.innerText;
	const withdrawal =
		'Right of Withdrawal Information\nImmediate delivery\n14-day cancellation right';
	button.innerText = 'I accept';
	body.innerText = withdrawal;
	await poll();
	assert.equal(clicks.length, 4);
	await popup('stop');
	await poll();
	assert.equal((await popup('status')).path, undefined);
	await popup({ paths: ['/p/a', '/p/b'], withdrawal: true });
	button.innerText = 'Get';
	await load();
	button.innerText = 'Add to library';
	body.innerText = checkout;
	await poll();
	button.innerText = 'I accept';
	body.innerText = 'Other agreement';
	await poll();
	assert.equal(clicks.at(-1), 'Add to library');
	body.innerText = withdrawal;
	await poll();
	await poll();
	assert.equal(clicks.filter((c) => c === 'I accept').length, 1);
	assert.equal((await popup('status')).path, '/p/a');
	button.innerText = 'Close';
	body.innerText = 'Final Step';
	await poll();
	assert.equal((await popup('status')).path, '/p/b');
	await popup('stop');
});
