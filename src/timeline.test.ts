import { describe, expect, it } from "vitest";
import { screenOf } from "./camera";
import { BASELINE_METRES, NORTH, SOUTH } from "./data/points";
import type { LngLat } from "./geo";
import { BY_HAND_METRES, DURATION, frameAt, SCENES, stageOf, type SceneId } from "./timeline";

const PC = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const sceneOf = (id: SceneId) => SCENES.find((scene) => scene.id === id)!;
const endOf = (id: SceneId) => sceneOf(id).end;
const lineAt = (t: number, id: string) => frameAt(t, PC).lines.find((line) => line.id === id);

describe("場面の並び", () => {
	it("すき間なくつながる", () => {
		expect(SCENES[0]!.start).toBe(0);
		SCENES.slice(1).forEach((scene, i) => expect(scene.start).toBe(SCENES[i]!.end));
		expect(SCENES.at(-1)!.end).toBe(DURATION);
	});

	it("どの時刻にも、壊れていない状態がある", () => {
		for (let t = 0; t <= DURATION; t += 0.25) {
			const { camera, lines, lights, rods, journey } = frameAt(t, PHONE);
			expect(Number.isFinite(camera.zoom)).toBe(true);
			expect(camera.center.every(Number.isFinite)).toBe(true);
			for (const { progress } of [...lines, ...journey.legs]) {
				expect(progress).toBeGreaterThanOrEqual(0);
				expect(progress).toBeLessThanOrEqual(1);
			}
			for (const { glow } of lights) expect(Number.isFinite(glow)).toBe(true);
			for (const { metres, opacity } of rods) {
				expect(metres).toBeGreaterThanOrEqual(0);
				expect(opacity).toBeGreaterThanOrEqual(0);
			}
		}
	});

	it("止まっていた場面の終わりから次へ進んでも、地図が飛ばない", () => {
		for (const { end } of SCENES.slice(0, -1)) {
			for (const size of [PC, PHONE]) {
				const before = frameAt(end - 0.001, size).camera;
				const after = frameAt(end + 0.001, size).camera;
				expect(after.zoom).toBeCloseTo(before.zoom, 1);
				const [x, y] = screenOf(before, size)(after.center);
				expect(Math.hypot(x - size.width / 2, y - size.height / 2)).toBeLessThan(3);
			}
		}
	});
});

describe("基線", () => {
	it("測る場面までは引かれておらず、終わりに5209.97mになる", () => {
		expect(lineAt(endOf("marks"), "baseline")).toBeUndefined();
		expect(frameAt(endOf("measure"), PC).measure!.metres).toBeCloseTo(5209.97, 2);
	});

	it("竿は1本ずつ置かれ、長さは後戻りしない", () => {
		let previous = 0;
		const seen = new Set<number>();
		for (let t = sceneOf("rod").start; t < endOf("measure"); t += 0.05) {
			const metres = Math.round((lineAt(t, "baseline")?.progress ?? 0) * BASELINE_METRES * 1000) / 1000;
			expect(metres).toBeGreaterThanOrEqual(previous);
			previous = metres;
			seen.add(metres);
		}
		for (let metres = 4; metres <= BY_HAND_METRES; metres += 4) expect(seen.has(metres)).toBe(true);
	});

	it("竿は3本だけで、場面の終わりには端と端が付いて並んでいる", () => {
		const { rods } = frameAt(endOf("lay"), PC);
		expect(rods.map(({ name }) => name)).toEqual(["A", "B", "C"]);
		expect(rods.map(({ metres }) => metres)).toEqual([12, 16, 20]);
		for (const { aside } of rods) expect(aside).toBeCloseTo(0);
	});
});

describe("菱形", () => {
	it("対角線は、視線が両方の点に届いてから引かれる", () => {
		for (const id of ["first", "second", "third"] as const) {
			const { start, end } = sceneOf(id);
			for (let t = start; t < end; t += 0.05) {
				const { lines } = frameAt(t, PC);
				const diagonal = lines.find((line) => line.id === `${id}-diagonal`);
				if (!diagonal || diagonal.progress === 0) continue;
				const sights = lines.filter((line) => line.id.startsWith(`${id}-sight`));
				expect(sights).toHaveLength(4);
				for (const sight of sights) expect(sight.progress).toBe(1);
			}
		}
	});

	it("ねらう場面では、計算で出る対角線をまだ見せない", () => {
		expect(lineAt(endOf("aim"), "first-sight-3")!.progress).toBe(1);
		expect(lineAt(endOf("aim"), "first-diagonal")).toBeUndefined();
	});

	it("前の場面で引いた線は、次の場面でも残る", () => {
		expect(lineAt(endOf("third"), "baseline")!.progress).toBe(1);
		expect(lineAt(endOf("third"), "first-diagonal")!.progress).toBe(1);
	});
});

describe("見える範囲", () => {
	const inside = (points: readonly LngLat[], id: SceneId, size: typeof PC) => {
		const project = screenOf(frameAt(endOf(id), size).camera, size);
		const { left, right, top, bottom } = stageOf(size);
		return points.every((point) => {
			const [x, y] = project(point);
			return x > left + 10 && x < right - 10 && y > top + 10 && y < bottom - 10;
		});
	};

	it.each([
		["PC", PC],
		["スマホ", PHONE],
		["横向きのスマホ", LANDSCAPE],
	])("%sで、場面の終わりの主役が解説に隠れない", (_name, size) => {
		for (const id of ["measure", "first", "second", "third"] as const) {
			const { from, to } = frameAt(endOf(id), size).measure!;
			expect(inside([from, to], id, size), id).toBe(true);
		}
		expect(inside([SOUTH.at, NORTH.at], "marks", size)).toBe(true);
		const { stops } = frameAt(endOf("order"), size).journey;
		expect(inside(stops.map(({ at }) => at), "order", size)).toBe(true);
		// 稚内・根室・沖縄
		expect(inside([[141.7, 45.4], [145.7, 43.3], [127.7, 26.2]], "japan", size)).toBe(true);
	});
});

describe("歩いた順番", () => {
	it("連光寺村から始まり、最後に連光寺村へ戻る", () => {
		const { stops, legs } = frameAt(endOf("order"), PC).journey;
		expect(stops.map(({ numbers }) => numbers).filter(Boolean)).toEqual(["15", "2", "3", "4"]);
		for (const { progress } of legs) expect(progress).toBe(1);
	});
});

describe("全国", () => {
	it("最後には1914年に届き、各地の13本の基線が灯る", () => {
		const { network, bases } = frameAt(endOf("japan"), PC);
		expect(network.year).toBe(1914);
		expect(bases).toHaveLength(13);
	});

	it("基線は、測られた年より前には灯らない", () => {
		for (let t = sceneOf("japan").start; t < endOf("japan"); t += 0.2) {
			const { network, bases } = frameAt(t, PC);
			for (const { base } of bases) expect(network.year).toBeGreaterThan(base.year);
		}
	});

	it("最後の場面だけ、いまの地図になる", () => {
		expect(frameAt(endOf("japan"), PC).today).toBe(false);
		expect(frameAt(DURATION, PC).today).toBe(true);
	});
});
