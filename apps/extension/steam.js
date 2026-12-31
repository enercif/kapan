(() => {
	const discount = (node) =>
		[...node.querySelectorAll('.discount_pct')].some((el) =>
			/^[-−]\s*100\s*%$/.test(el.textContent.trim())
		);
	const visible = (node) => node && node.getClientRects().length > 0;
	const send = (message) => browser.runtime.sendMessage(message);
	const signedIn = () =>
		!!document.querySelector('#account_pulldown, #global_actions .playerAvatar');
	if (location.pathname.startsWith('/search/')) {
		function collect() {
			const names = {};
			for (const link of document.querySelectorAll('a.search_result_row[href]')) {
				const path = /^\/app\/\d+(?=\/|$)/.exec(link.pathname)?.[0];
				if (path && link.origin === location.origin && discount(link))
					names[path] = link.querySelector('.title')?.textContent.trim() || path;
			}
			return { steam: true, signedIn: signedIn(), paths: Object.keys(names), names };
		}
		browser.runtime.onMessage.addListener((msg) => {
			if (msg === 'scheduled-collect')
				return Promise.resolve({
					...collect(),
					ready: !!document.querySelector(
						'#search_resultsRows, #search_result_container .search_results_count'
					)
				});
			if (msg === 'collect') return Promise.resolve(collect());
		});
		let timer;
		const refresh = () => send(collect().paths.length);
		new MutationObserver(() => {
			clearTimeout(timer);
			timer = setTimeout(refresh, 250);
		}).observe(document.body, { subtree: true, childList: true, characterData: true });
		refresh();
		return;
	}
	const path = /^\/app\/\d+(?=\/|$)/.exec(location.pathname)?.[0];
	if (!path) return;
	const report = (action) => send({ action, path });
	const label = (el) => el.innerText.trim().replace(/\s+/g, ' ').toLowerCase();
	function claimButton() {
		const matches = [];
		for (const box of document.querySelectorAll('.game_area_purchase_game')) {
			if (!visible(box) || !discount(box)) continue;
			for (const el of box.querySelectorAll('a,button')) {
				if (
					visible(el) &&
					!el.disabled &&
					/^(add to account|zum account hinzufügen|zum konto hinzufügen)$/.test(label(el))
				)
					matches.push(el);
			}
		}
		return matches.length === 1 ? matches[0] : null;
	}
	let attempts = 0;
	async function check() {
		const phase = await report('state');
		if (!phase) return;
		const retry = () => setTimeout(check, 750);
		if (visible(document.querySelector('#ageYear'))) return retry();
		if (visible(document.querySelector('.game_area_already_owned'))) return report('owned');
		if (phase === 'ordered') return retry();
		if (!signedIn()) {
			if (++attempts < 6) return retry();
			return report('login');
		}
		const base = document
			.querySelector('.game_area_dlc_bubble a[href*="/app/"]')
			?.href.match(/\/app\/(\d+)/)?.[1];
		if (!base && document.querySelector('.game_area_dlc_bubble')) return report('unknownBase');
		try {
			const response = await fetch(location.origin + '/dynamicstore/userdata/?t=' + Date.now(), {
				credentials: 'include',
				cache: 'no-store'
			});
			if (!response.ok) return report('libraryError');
			const { rgOwnedApps } = await response.json();
			if (Array.isArray(rgOwnedApps)) {
				if (rgOwnedApps.includes(Number(path.slice(5)))) return report('owned');
				if (base && !rgOwnedApps.includes(Number(base))) return report('dlc');
			} else return report('libraryError');
		} catch {
			return report('libraryError');
		}
		const button = claimButton();
		if (button) {
			if (
				(await report('claim')) &&
				button === claimButton() &&
				!visible(document.querySelector('.game_area_already_owned'))
			)
				button.click();
			return;
		}
		if (
			[...document.querySelectorAll('.game_area_purchase_game a')].some(
				(el) => visible(el) && /^(play game|spiel starten|spielen)$/.test(label(el))
			)
		)
			return report('play');
		return report('skip');
	}
	setTimeout(check, 2000);
})();
