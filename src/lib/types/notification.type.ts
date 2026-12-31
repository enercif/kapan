import type { Status } from './status.type';

export type NotificationInsert = {
	title: string;
	message: string;
	level: string;
	created_at: string;
	provider: string;
	status: Status;
};
