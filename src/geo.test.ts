import { describe, expect, it } from "vitest";
import { angleAt, bearing, distance, fromMercator, toMercator } from "./geo";
import { POINTS } from "./data/points";

const { shimomizo, zama, tobio, nagatsuta, renkoji, sengen, tanzawa, kano } = POINTS;

describe("distance", () => {
	it("基線の長さが、1882年の実測 5209.97m と1m以内で合う", () => {
		expect(Math.abs(distance(shimomizo.at, zama.at) - 5209.97)).toBeLessThan(1);
	});

	it("対角線が 14.4km → 36.9km → 76.1km とのびる", () => {
		expect(distance(tobio.at, nagatsuta.at) / 1000).toBeCloseTo(14.4, 1);
		expect(distance(renkoji.at, sengen.at) / 1000).toBeCloseTo(36.9, 1);
		expect(distance(tanzawa.at, kano.at) / 1000).toBeCloseTo(76.1, 1);
	});

	it("同じ点なら0になる", () => {
		expect(distance(zama.at, zama.at)).toBe(0);
	});
});

describe("bearing / angleAt", () => {
	it("真東は90度、真南は180度", () => {
		expect(bearing([139, 0], [140, 0])).toBeCloseTo(90);
		expect(bearing([139, 35], [139, 34])).toBeCloseTo(180);
	});

	it("三角形の内角の和は、ほぼ180度", () => {
		const sum =
			angleAt(shimomizo.at, zama.at, tobio.at) +
			angleAt(zama.at, shimomizo.at, tobio.at) +
			angleAt(tobio.at, shimomizo.at, zama.at);
		expect(sum).toBeCloseTo(180, 1);
	});
});

describe("mercator", () => {
	it("往復しても元の座標に戻る", () => {
		const [lng, lat] = fromMercator(toMercator(kano.at));
		expect(lng).toBeCloseTo(kano.at[0], 9);
		expect(lat).toBeCloseTo(kano.at[1], 9);
	});
});
