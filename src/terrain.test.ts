import { describe, expect, it } from "vitest";
import { gsiToTerrarium, SEA_LEVEL } from "./terrain";

const convert = (r: number, g: number, b: number) => {
	const pixel = new Uint8ClampedArray([r, g, b, 255]);
	gsiToTerrarium(pixel);
	return pixel[0]! * 256 + pixel[1]! + pixel[2]! / 256 - 32768;
};
const encode = (metres: number) => {
	const x = Math.round(metres * 100) + (metres < 0 ? 2 ** 24 : 0);
	return [x >> 16, (x >> 8) & 255, x & 255] as const;
};

describe("gsiToTerrarium", () => {
	it.each([0, 97.17, 1567.01, 3775.51, -3.5])("標高 %sm をそのまま移す", (metres) => {
		expect(convert(...encode(metres))).toBeCloseTo(metres, 1);
	});

	it("データの無い所（海）は、陸と区別できる低い値にする", () => {
		expect(convert(128, 0, 0)).toBe(SEA_LEVEL);
		expect(SEA_LEVEL).toBeLessThan(-10);
	});
});
