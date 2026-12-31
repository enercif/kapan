import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const procs: ChildProcess[] = [];
async function launch(cmd: string, args: string[]) {
	const child = spawn(cmd, args, {
		stdio: 'ignore',
		env: { HOME: process.env.HOME, PATH: process.env.PATH, DISPLAY: ':99' }
	});
	await once(child, 'spawn');
	procs.push(child);
}
export async function startDisplay() {
	await launch('Xvfb', [':99', '-screen', '0', '1440x900x24', '-nolisten', 'tcp']);
	for (let i = 0; i < 60 && !existsSync('/tmp/.X11-unix/X99'); i++) await sleep(100);
	if (!existsSync('/tmp/.X11-unix/X99')) throw new Error('Xvfb failed to start');
	await launch('openbox', ['--sm-disable']);
	await launch('x11vnc', ['-display', ':99', '-localhost', '-forever', '-nopw', '-quiet']);
	await launch('websockify', ['--web', '/usr/share/novnc', '6080', '127.0.0.1:5900']);
	await sleep(400);
	if (procs.some((p) => p.exitCode !== null || p.signalCode))
		throw new Error('Virtual desktop failed to start');
}
export async function stopDisplay() {
	await Promise.all(
		procs
			.splice(0)
			.reverse()
			.map(async (child) => {
				if (child.exitCode !== null || child.signalCode) return;
				const exited = once(child, 'exit');
				child.kill();
				const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
				try {
					await exited;
				} finally {
					clearTimeout(timer);
				}
			})
	);
}
