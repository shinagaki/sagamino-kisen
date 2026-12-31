import { describe, expect, it } from "vitest";
import { between, fit, screenOf } from "./camera";
import { POINTS } from "./data/points";
import { toMercator } from "./geo";

const { shimomizo, zama, tanzawa, kano } = POINTS;
const insets = { top: 80, right: 100, bottom: 190, left: 100 };

describe("fit", () => {
	it.each([
		["PC", { width: 1440, height: 900 }],
		["スマホ", { width: 390, height: 844 }],
	])("%sで、渡した点がすべて余白の内側に入る", (_name, size) => {
		const project = screenOf(fit([tanzawa.at, kano.at], size, insets), size);
		for (const point of [tanzawa.at, kano.at]) {
			const [x, y] = project(point);
			expect(x).toBeGreaterThanOrEqual(insets.left - 0.5);
			expect(x).toBeLessThanOrEqual(size.width - insets.right + 0.5);
			expect(y).toBeGreaterThanOrEqual(insets.top - 0.5);
			expect(y).toBeLessThanOrEqual(size.height - insets.bottom + 0.5);
		}
	});
});

describe("between", () => {
	const size = { width: 1440, height: 900 };
	const near = fit([shimomizo.at, zama.at], size, insets);
	const far = fit([tanzawa.at, kano.at], size, insets);

	it("両端では元のカメラに一致する", () => {
		expect(between(near, far, 0)).toEqual(near);
		expect(between(near, far, 1)).toEqual(far);
	});

	it("引く途中で、動かない点がある（画面が横に流れない）", () => {
		// 拡大の中心になる点の画面位置が、途中でも変わらない
		const [a, b] = [toMercator(near.center), toMercator(far.center)];
		const [sa, sb] = [2 ** near.zoom, 2 ** far.zoom];
		const still = [0, 1].map((i) => (a[i]! * sa - b[i]! * sb) / (sa - sb));
		const offset = (k: number) => {
			const c = between(near, far, k);
			const m = toMercator(c.center);
			return [0, 1].map((i) => (still[i]! - m[i]!) * 2 ** c.zoom);
		};
		for (const k of [0.25, 0.5, 0.75]) {
			expect(offset(k)[0]).toBeCloseTo(offset(0)[0]!, 6);
			expect(offset(k)[1]).toBeCloseTo(offset(0)[1]!, 6);
		}
	});
});
