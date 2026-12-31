import { describe, expect, it } from "vitest";
import { FIRST_YEAR, LAST_YEAR, NETWORK } from "./network";

describe("全国の三角網", () => {
	it("1883年から1913年までの間に、すべての辺がのびきる", () => {
		expect(NETWORK.edges).toHaveLength(833);
		expect([FIRST_YEAR, LAST_YEAR]).toEqual([1883, 1914]);
		for (const { year, span } of NETWORK.edges) {
			expect(year).toBeGreaterThanOrEqual(FIRST_YEAR);
			expect(year + span).toBeLessThanOrEqual(LAST_YEAR + 1e-9);
		}
	});

	it("測った年の順に並んでいる", () => {
		const years = NETWORK.edges.map(({ year }) => year);
		expect(years).toEqual([...years].sort((a, b) => a - b));
	});

	it("北海道は1902年より後、沖縄は1912年より後", () => {
		const after = (test: (at: readonly [number, number]) => boolean) =>
			Math.min(...NETWORK.edges.filter(({ from, to }) => test(from) && test(to)).map(({ year }) => year));
		expect(after(([, lat]) => lat > 42.6)).toBeGreaterThanOrEqual(1902);
		expect(after(([lng, lat]) => lng < 128.5 && lat < 28)).toBeGreaterThanOrEqual(1912);
	});
});
