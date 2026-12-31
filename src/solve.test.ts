import { describe, expect, it } from "vitest";
import { POINTS } from "./data/points";
import { distance } from "./geo";
import { solveFirst } from "./solve";

describe("第一増大の計算", () => {
	const { west, east, metres } = solveFirst();

	it("1辺と角度だけから出した長さが、座標から出した距離と合う", () => {
		const direct = distance(POINTS.tobio.at, POINTS.nagatsuta.at);
		expect(Math.abs(metres / direct - 1)).toBeLessThan(0.0001);
		expect(Math.abs(west.fromNorth / distance(POINTS.shimomizo.at, POINTS.tobio.at) - 1)).toBeLessThan(0.0001);
	});

	it("三角形の角を足すと180度になる", () => {
		for (const { north, south, top } of [west, east]) expect(north + south + top).toBeCloseTo(180);
	});
});
