import { describe, expect, it } from "vitest";
import { createLoop, Player } from "./player";

describe("Player", () => {
	it("動かしている間だけ時刻が進み、決めた時刻で止まる", () => {
		const player = new Player(10);
		player.advance(1);
		expect(player.time).toBe(0);
		player.play(6);
		player.advance(4);
		expect(player.time).toBe(4);
		player.advance(100);
		expect(player.time).toBe(6);
		expect(player.playing).toBe(false);
	});

	it("止まった所から、次の時刻まで続きを動かせる", () => {
		const player = new Player(10);
		player.play(4);
		player.advance(4);
		player.play(9);
		player.advance(1);
		expect(player.time).toBe(5);
		expect(player.playing).toBe(true);
	});

	it("もう着いている時刻までなら、動き出さない", () => {
		const player = new Player(10);
		player.seek(6);
		player.play(6);
		expect(player.playing).toBe(false);
	});

	it("範囲の外へは動かない", () => {
		const player = new Player(10);
		player.seek(-5);
		expect(player.time).toBe(0);
		player.seek(50);
		expect(player.time).toBe(10);
	});
});

describe("createLoop", () => {
	const setup = () => {
		const queue: FrameRequestCallback[] = [];
		const steps: number[] = [];
		let running = true;
		const loop = createLoop(
			(dt) => {
				steps.push(dt);
				return running;
			},
			(callback) => queue.push(callback),
		);
		const frame = (now: number) => queue.splice(0).forEach((callback) => callback(now));
		return { queue, steps, loop, frame, stop: () => (running = false) };
	};

	it("何度 wake しても、予約は1つだけ（旧版の積み重なる不具合）", () => {
		const { queue, loop, frame } = setup();
		loop.wake();
		loop.wake();
		loop.wake();
		expect(queue).toHaveLength(1);
		frame(0);
		loop.wake();
		expect(queue).toHaveLength(1);
	});

	it("止まったら予約を残さず、もう一度 wake できる", () => {
		const { queue, loop, frame, stop } = setup();
		loop.wake();
		stop();
		frame(0);
		expect(queue).toHaveLength(0);
		loop.wake();
		expect(queue).toHaveLength(1);
	});

	it("再開した直後や、タブを離れていた間のぶんは一気に進めない", () => {
		const { steps, loop, frame } = setup();
		loop.wake();
		frame(5000);
		frame(5016);
		frame(65000);
		expect(steps[0]).toBe(0);
		expect(steps[1]).toBeCloseTo(0.016);
		expect(steps[2]).toBeLessThanOrEqual(0.1);
	});
});
