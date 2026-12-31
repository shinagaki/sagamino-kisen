/** 1フレームで進める時間の上限（秒）。タブを離れて戻ったときに飛ばないようにする */
const MAX_STEP = 0.1;

/** 再生位置と、次に止まる時刻だけを持つ。描画のことは知らない */
export class Player {
	time = 0;
	playing = false;
	private until = 0;

	constructor(readonly duration: number) {}

	/** until まで進んで、そこで止まる */
	play(until: number) {
		this.until = Math.min(this.duration, until);
		this.playing = this.time < this.until;
	}

	pause() {
		this.playing = false;
	}

	seek(time: number) {
		this.time = Math.min(this.duration, Math.max(0, time));
	}

	advance(seconds: number) {
		if (!this.playing) return;
		this.time = Math.min(this.until, this.time + seconds);
		if (this.time >= this.until) this.playing = false;
	}
}

/**
 * step が true を返す間だけ回るループ。
 * wake を何度呼んでも、予約されるフレームは常に1つ。
 */
export function createLoop(
	step: (seconds: number) => boolean,
	schedule: (callback: FrameRequestCallback) => unknown = requestAnimationFrame,
) {
	let scheduled = false;
	let previous: number | null = null;

	const frame = (now: number) => {
		scheduled = false;
		const seconds = previous === null ? 0 : Math.min(MAX_STEP, (now - previous) / 1000);
		previous = now;
		if (step(seconds)) wake();
		else previous = null;
	};
	const wake = () => {
		if (scheduled) return;
		scheduled = true;
		schedule(frame);
	};
	return { wake };
}
