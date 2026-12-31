browser.runtime.onMessage.addListener((count, sender) => {
	if (!sender.tab || !Number.isSafeInteger(count) || count < 0) return;
	const tabId = sender.tab.id;
	browser.browserAction.setBadgeText({ tabId, text: String(count) });
	browser.browserAction.setTitle({ tabId, title: `Kapan · ${count} offers marked −100%` });
});

const store = 'https://store.epicgames.com';
const steamStore = 'https://store.steampowered.com';
const steamId = (path) => /^\/app\/(\d+)(?:\/|$)/.exec(path)?.[1];
let job;
let history = [];
const productId = (path) => /^\/(?:[\w-]+\/)?p\/([\w-]+)\/?$/.exec(path)?.[1];

function startQueue(message, finish) {
	if (job) throw new Error('A store job is already running');
	const games = new Map();
	for (const path of message.paths) {
		const id = message.steam ? steamId(path) : productId(path);
		if (id && !games.has(id)) games.set(id, message.steam ? '/app/' + id : path.replace(/\/$/, ''));
	}
	const queue = [...games.values()];
	if (!queue.length) return finish?.({ foundLinks: [], processedGames: [] });
	history = [];
	job = {
		queue,
		total: queue.length,
		finish,
		processedGames: [],
		foundLinks: queue.map((p) => (message.steam ? steamStore : store) + p),
		withdrawal: message.withdrawal === true,
		steam: !!message.steam,
		names: message.names
	};
	return next(job);
}

function record(run, result) {
	const title = run.names?.[run.path] || (run.finish && run.title) || run.path.split('/').pop();
	history.push(title + ' – ' + result);
	const status =
		{
			Eingelöst: 'redeemed',
			'Bereits in der Bibliothek': 'already_in_library',
			'Basisspiel fehlt': 'base_game_missing',
			'Free-to-play übersprungen': 'free_to_play'
		}[result] || 'failed';
	run.processedGames.push({ title, status });
}
function finishQueue(run, error) {
	job = null;
	run.finish?.({ foundLinks: run.foundLinks, processedGames: run.processedGames, error });
}

async function next(run, result) {
	if (run !== job || run.busy) return;
	run.busy = true;
	clearTimeout(run.timer);
	clearTimeout(run.verify);
	if (result) record(run, result);
	run.path = run.queue.shift();
	if (!run.path) {
		finishQueue(run);
		return;
	}
	run.phase = 'product';
	run.continued = false;
	run.accepted = false;
	run.orderFrame = null;
	run.title = '';
	try {
		const url = run.steam ? steamStore + run.path + '/' : store + run.path;
		const tab =
			run.id == null
				? await browser.tabs.create({ url })
				: await browser.tabs.update(run.id, { url });
		run.id = tab.id;
		if (job !== run) return;
		run.busy = false;
		run.timer = setTimeout(() => stop(run, 'Bitte im Store-Tab prüfen'), 120000);
	} catch {
		stop(run, 'Tab konnte nicht geöffnet werden');
	}
}

function stop(run, reason) {
	if (!run || run !== job) return;
	clearTimeout(run.timer);
	clearTimeout(run.verify);
	record(run, reason);
	finishQueue(run, reason);
}

browser.tabs.onRemoved.addListener((id) => {
	if (job?.id === id) stop(job, 'Tab geschlossen');
});

browser.runtime.onMessage.addListener((message, sender) => {
	if (sender.url === browser.runtime.getURL('popup.html')) {
		if (message === 'status')
			return Promise.resolve({
				path: job?.path,
				phase: job?.phase,
				steam: job?.steam,
				name: job?.names?.[job.path],
				total: job?.total,
				history
			});
		if (message === 'stop') stop(job, 'Gestoppt');
		if (message.paths && !job) return startQueue(message);
		return;
	}
	const run = job;
	if (!run || run.busy || sender.tab?.id !== run.id || !message?.action) return;
	const url = new URL(sender.url);
	if (run.steam) {
		if (
			sender.frameId !== 0 ||
			url.origin !== steamStore ||
			steamId(url.pathname) !== steamId(run.path) ||
			message.path !== run.path
		)
			return;
		if (message.action === 'state') return Promise.resolve(run.phase);
		if (message.action === 'owned')
			return next(run, run.phase === 'ordered' ? 'Eingelöst' : 'Bereits in der Bibliothek');
		if (run.phase !== 'product') return;
		if (message.action === 'login') return stop(run, 'Bitte bei Steam anmelden und erneut starten');
		if (message.action === 'dlc') return next(run, 'Basisspiel fehlt');
		if (message.action === 'unknownBase') return next(run, 'Basisspiel nicht erkannt');
		if (message.action === 'libraryError')
			return next(run, 'Steam-Bibliothek konnte nicht geprüft werden');
		if (message.action === 'play') return next(run, 'Free-to-play übersprungen');
		if (message.action === 'skip') return next(run, 'Kein eindeutiges Gratisangebot');
		if (message.action !== 'claim') return;
		run.phase = 'ordered';
		const path = run.path;
		// Steam may navigate away after adding a license. Recheck without a second click.
		const verify = async (attempt) => {
			if (run !== job || run.path !== path || run.busy) return;
			if (attempt === 2) return next(run, 'Besitz nicht bestätigt');
			try {
				await browser.tabs.update(run.id, { url: steamStore + path + '/' });
				if (run === job && run.path === path)
					run.verify = setTimeout(() => verify(attempt + 1), 6000);
			} catch {
				if (run.path === path) stop(run, 'Steam-Tab nicht erreichbar');
			}
		};
		run.verify = setTimeout(() => verify(0), 2000);
		return Promise.resolve(true);
	}
	const product =
		sender.frameId === 0 && url.origin === store && productId(url.pathname) === productId(run.path);
	if (message.action === 'init')
		return Promise.resolve((product || sender.frameId !== 0) && run.path);
	if (message.path !== run.path || (!product && sender.frameId === 0)) return;
	if (message.action === 'state')
		return Promise.resolve({
			phase: run.phase,
			title: run.title,
			continued: run.continued,
			canAccept: run.withdrawal && !run.accepted && run.orderFrame === sender.frameId
		});
	if (message.action === 'owned' && product) {
		return next(run, run.phase === 'ordered' ? 'Eingelöst' : 'Bereits in der Bibliothek');
	}
	if (message.action === 'get' && product && run.phase === 'product') {
		run.title = message.title;
		run.phase = 'checkout';
	} else if (message.action === 'continue' && run.phase === 'checkout' && !run.continued) {
		run.continued = true;
	} else if (message.action === 'order' && run.phase === 'checkout') {
		run.phase = 'ordered';
		run.orderFrame = sender.frameId;
	} else if (
		message.action === 'accept' &&
		run.phase === 'ordered' &&
		run.withdrawal &&
		!run.accepted &&
		run.orderFrame === sender.frameId
	) {
		run.accepted = true;
	} else if (message.action === 'confirmed' && run.phase === 'ordered') {
		return next(run, 'Eingelöst');
	} else return;
	return Promise.resolve(true);
});
