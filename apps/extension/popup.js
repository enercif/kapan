const button = document.querySelector('button');
const statusLine = document.querySelector('p');
const send = (message) => browser.runtime.sendMessage(message);
async function render() {
	const { path, phase, total, history, steam, name } = await send('status');
	const heading = document.querySelector('h1');
	const other = document.querySelector('#other');
	other.hidden = true;
	document.querySelector('label').hidden = true;
	document.querySelector('div').innerText = history.join('\n');
	let start;
	if (path) {
		heading.textContent = steam ? 'Kapan · Steam' : 'Kapan · Epic Games';
		const step = {
			product: 'Prüfe Bibliothek',
			checkout: 'Prüfe kostenlose Bestellung',
			ordered: 'Warte auf Bestätigung'
		};
		statusLine.textContent =
			history.length +
			1 +
			' von ' +
			total +
			' · ' +
			(name || path.split('/').pop()) +
			'\n' +
			step[phase] +
			'\nBei Rückfragen bitte den Store-Tab prüfen.';
		setTimeout(render, 1000);
		button.textContent = 'Automatik stoppen';
		start = () => send('stop');
	} else {
		const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
		const offers = await browser.tabs
			.sendMessage(tab.id, 'collect', { frameId: 0 })
			.catch(() => null);
		const paths = offers?.steam ? offers.paths : offers;
		const openSteam = () =>
			browser.tabs.create({
				url: 'https://store.steampowered.com/search/?maxprice=free&specials=1&ndl=1'
			});
		const openEpic = () =>
			browser.tabs.create({
				url: 'https://store.epicgames.com/de/browse?sortBy=currentPrice&sortDir=ASC&priceTier=tierDiscouted&category=Game&count=40'
			});
		heading.textContent = offers?.steam ? 'Kapan · Steam' : paths ? 'Kapan · Epic Games' : 'Kapan';
		other.hidden = false;
		other.textContent = offers?.steam ? 'Epic-Angebote öffnen' : 'Steam-Angebote öffnen';
		other.onclick = offers?.steam ? openEpic : openSteam;
		if (offers?.steam && !offers.signedIn) {
			statusLine.textContent =
				'Nach der Anmeldung Kapan erneut öffnen.\n\n' + Object.values(offers.names).join('\n');
			button.textContent = 'Bei Steam anmelden';
			start = () =>
				browser.tabs.update(tab.id, {
					url:
						'https://store.steampowered.com/login/?redir=' +
						encodeURIComponent('search/?maxprice=free&specials=1&ndl=1') +
						'&redir_ssl=1'
				});
		} else if (offers?.steam && paths.length) {
			statusLine.textContent =
				'Kapan fügt fehlende Gratisangebote deinem Steam-Account hinzu.\n\n' +
				Object.values(offers.names).join('\n');
			button.textContent = 'Bei Steam kostenlos einlösen (' + paths.length + ')';
			start = () => send(offers);
		} else if (paths?.length) {
			statusLine.textContent =
				paths.map((p) => p.split('/').pop()).join('\n') +
				'\n\nKapan klickt automatisch auf „Add to library“. Starte nur, wenn du über 18 bist, diese Zahlungsmethode nutzen darfst und der Epic-Lizenzvereinbarung zustimmst.';
			button.textContent = 'Alle kostenlos einlösen (' + paths.length + ')';
			const consent = document.querySelector('input');
			consent.checked = true;
			consent.parentElement.hidden = false;
			start = () => send({ paths, withdrawal: consent.checked });
		} else {
			statusLine.textContent = paths
				? 'Keine Angebote mit −100 % gefunden.'
				: 'Öffne die Angebote und starte Kapan dort erneut.';
			button.textContent = offers?.steam ? 'Steam-Angebote öffnen' : 'Epic-Angebote öffnen';
			start = offers?.steam ? openSteam : openEpic;
		}
	}
	button.hidden = false;
	button.onclick = async () => {
		button.disabled = true;
		await start();
		window.close();
	};
	button.focus();
}
render();
