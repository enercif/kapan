import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, writeFile, rm, unlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

const report = z.object({
	foundLinks: z.array(z.string()),
	error: z.string().optional(),
	processedGames: z.array(
		z.object({
			title: z.string(),
			status: z.enum([
				'redeemed',
				'already_in_library',
				'free_to_play',
				'base_game_missing',
				'failed'
			])
		})
	)
});

// Firefox DevTools uses byte-counted JSON frames. Only load the bundled temporary add-on.
async function install(socketPath: string, addonPath: string, signal: AbortSignal) {
	while (!signal.aborted) {
		const socket = connect({ path: socketPath, signal });
		try {
			await once(socket, 'connect');
		} catch (e) {
			if (!['ENOENT', 'ECONNREFUSED'].includes((e as NodeJS.ErrnoException).code || '')) throw e;
			await sleep(100, undefined, { signal });
			continue;
		}
		try {
			const send = (packet: object) => {
				const json = JSON.stringify(packet);
				socket.write(Buffer.byteLength(json) + ':' + json);
			};
			let data = Buffer.alloc(0);
			let actor: string | undefined;
			for await (const chunk of socket) {
				data = Buffer.concat([data, chunk]);
				while (data.includes(58)) {
					const i = data.indexOf(58);
					const end = i + 1 + Number(data.subarray(0, i).toString());
					if (data.length < end) break;
					const packet = JSON.parse(data.subarray(i + 1, end).toString());
					data = data.subarray(end);
					if (packet.error) throw new Error(packet.message || packet.error);
					if (packet.applicationType) send({ to: 'root', type: 'getRoot' });
					else if (packet.addonsActor) {
						actor = packet.addonsActor;
						send({ to: actor, type: 'installTemporaryAddon', addonPath });
					} else if (actor && packet.from === actor && packet.addon) {
						await unlink(socketPath);
						return;
					}
				}
			}
			throw new Error('Firefox closed the add-on connection');
		} finally {
			socket.destroy();
		}
	}
	throw new Error('Firefox startup cancelled');
}

export async function runFirefox(
	store: 'steam' | 'epic',
	mode: 'login' | 'redeem',
	profile: string
) {
	const dir = await mkdtemp(join(tmpdir(), 'kapan-'));
	const socket = join(dir, 'firefox.sock');
	const addon = join(dir, 'addon');
	const token = '/' + randomUUID();
	const result = Promise.withResolvers<z.infer<typeof report>>();
	const server = createServer(async (req, res) => {
		if (req.method !== 'POST' || req.url !== token) {
			res.writeHead(404).end();
			return;
		}
		try {
			let text = '';
			req.setEncoding('utf8');
			for await (const part of req) {
				text += part;
				if (text.length > 1000000) throw new Error('Oversized report');
			}
			const value = report.parse(JSON.parse(text));
			res.writeHead(200).end('ok');
			result.resolve(value);
		} catch {
			res.writeHead(400).end();
			result.reject(new Error('Invalid Kapan report'));
		}
	});
	const controller = new AbortController();
	try {
		server.listen(0, '127.0.0.1');
		await once(server, 'listening');
		const address = server.address();
		if (!address || typeof address === 'string') throw new Error('No local callback address');
		const callback = 'http://127.0.0.1:' + address.port + token;
		await cp(resolve('apps/extension'), addon, { recursive: true });
		const manifestPath = join(addon, 'manifest.json');
		const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
		manifest.permissions = ['http://127.0.0.1/*'];
		manifest.background.scripts.push('config.js', 'scheduled.js');
		await writeFile(manifestPath, JSON.stringify(manifest));
		await writeFile(
			join(addon, 'config.js'),
			'const task=' + JSON.stringify({ store, mode, callback }) + ';'
		);
		await mkdir(profile, { recursive: true, mode: 0o700 });
		const prefs = join(profile, 'user.js');
		const existing = await readFile(prefs, 'utf8').catch((e) => {
			if (e.code === 'ENOENT') return '';
			throw e;
		});
		if (!existing.includes('// Kapan local add-on loader'))
			await writeFile(
				prefs,
				existing +
					`
 // Kapan local add-on loader
 user_pref("devtools.chrome.enabled",true);
 user_pref("devtools.debugger.remote-enabled",true);
 user_pref("devtools.debugger.prompt-connection",false);
 user_pref("browser.sessionstore.resume_from_crash", false);
 user_pref("browser.shell.checkDefaultBrowser",false);
 user_pref("browser.startup.page",0);
 user_pref("browser.tabs.warnOnClose",false);
 `
			);
		const firefox = spawn(
			process.env.FIREFOX_PATH || '/usr/bin/firefox-esr',
			['--no-remote', '--profile', profile, '--start-debugger-server', socket, 'about:blank'],
			{
				env: {
					HOME: process.env.HOME,
					PATH: process.env.PATH,
					DISPLAY: process.env.DISPLAY || ':99',
					LANG: 'C.UTF-8'
				},
				stdio: 'ignore'
			}
		);
		const closed = once(firefox, 'exit');
		const quit = closed.then(([code, signal]) => {
			throw new Error('Firefox closed before completion (' + (signal || code) + ')');
		});
		try {
			await Promise.race([
				quit,
				install(socket, addon, AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]))
			]);
			const value = await Promise.race([
				result.promise,
				quit,
				sleep(mode === 'login' ? 300000 : 1800000, undefined, { signal: controller.signal }).then(
					() => {
						throw new Error('Firefox job timed out');
					}
				)
			]);
			await Promise.race([closed, sleep(4000, undefined, { signal: controller.signal })]);
			return value;
		} finally {
			controller.abort();
			if (firefox.pid && firefox.exitCode === null && !firefox.signalCode) {
				firefox.kill('SIGTERM');
				const kill = setTimeout(() => firefox.kill('SIGKILL'), 8000);
				try {
					await closed;
				} finally {
					clearTimeout(kill);
				}
			}
		}
	} finally {
		server.close();
		server.closeAllConnections();
		await rm(dir, { recursive: true, force: true });
	}
}
