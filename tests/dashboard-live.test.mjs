import assert from 'node:assert/strict';
import { test } from 'node:test';
import { live, notifyLive } from '../src/lib/server/live.ts';

for (const flag of ['logging', 'redeeming']) {
	test(`dashboard clears ${flag} when completion arrives during history delivery`, async () => {
		let busy = true;
		const stream = live(async () => ({ [flag]: busy, history: ['done'] }))();
		const history = stream.next();
		if (flag === 'logging') await history;
		busy = false;
		notifyLive();
		assert.equal((await history).value[flag], true);
		const next = stream.next();
		// A later update must not be needed to see the completed job.
		await new Promise((resolve) => setImmediate(resolve));
		const result = await Promise.race([next, null]);
		assert.deepEqual(result?.value, { [flag]: false, history: ['done'] });
		await stream.return();
	});
}
