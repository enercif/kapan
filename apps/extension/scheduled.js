// Only the server's temporary copy includes this script and its per-run configuration.
(async () => {
	const steam = task.store === 'steam';
	const search = steam
		? steamStore + '/search/?maxprice=free&specials=1&ndl=1'
		: store +
			'/de/browse?sortBy=currentPrice&sortDir=ASC&priceTier=tierDiscouted&category=Game&count=40';
	const empty = { foundLinks: [], processedGames: [] };
	const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
	async function run() {
		const login = task.mode === 'login';
		const tab = await browser.tabs.create({ url: search });
		// Window management is optional. A refused fullscreen request must not stop a job.
		await browser.windows.update(tab.windowId, { state: 'fullscreen' }).catch(() => {});
		let previous,
			stable = 0,
			redirected = false;
		for (let i = 0; i < (login ? 280 : 90); i++) {
			await sleep(1000);
			const current = await browser.tabs.get(tab.id);
			if (current.status !== 'complete') continue;
			const data = await browser.tabs
				.sendMessage(tab.id, 'scheduled-collect', { frameId: 0 })
				.catch(() => null);
			if (!data || !!data.steam !== steam || !data.ready) {
				stable = 0;
				continue;
			}
			if (!data.signedIn) {
				if (login && !steam && !redirected && i >= 8) {
					redirected = true;
					await browser.tabs.update(tab.id, {
						url: 'https://www.epicgames.com/id/login?redirectUrl=' + encodeURIComponent(search)
					});
				}
				if (login && steam && !redirected) {
					redirected = true;
					await browser.tabs.update(tab.id, {
						url:
							steamStore +
							'/login/?redir=' +
							encodeURIComponent('search/?maxprice=free&specials=1&ndl=1') +
							'&redir_ssl=1'
					});
				}
				if (!login && i > 10) throw new Error('Please log in to ' + task.store + ' again');
				continue;
			}
			if (login) return empty;
			const key = JSON.stringify(data.paths);
			stable = previous === key ? stable + 1 : 0;
			previous = key;
			if (stable < (data.paths.length ? 3 : 8)) continue;
			return new Promise((resolve, reject) => {
				try {
					Promise.resolve(startQueue({ ...data, withdrawal: !steam }, resolve)).catch(reject);
				} catch (error) {
					reject(error);
				}
			});
		}
		throw new Error('Could not confirm ' + task.store + ' ' + (login ? 'login' : 'offer list'));
	}
	let result;
	try {
		result = await run();
	} catch (e) {
		result = { ...empty, error: String(e.message || e) };
	}
	const response = await fetch(task.callback, { method: 'POST', body: JSON.stringify(result) });
	if (response.ok)
		for (const window of await browser.windows.getAll()) await browser.windows.remove(window.id);
})();
