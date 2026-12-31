export type RedeemLog = {
	type: 'redeem';
	foundLinks: string[];
	error: string | undefined;
	processedGames: {
		title: string;
		status: 'redeemed' | 'already_in_library' | 'free_to_play' | 'base_game_missing' | 'failed';
	}[];
};

export type LoginLog = {
	type: 'login';
	error: string | undefined;
};

export type LogEntry = RedeemLog | LoginLog;
