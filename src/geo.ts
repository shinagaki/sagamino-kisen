/** [経度, 緯度]（度） */
export type LngLat = readonly [number, number];
/** Webメルカトルの座標。世界全体が 0〜1 */
export type Mercator = readonly [number, number];

const RAD = Math.PI / 180;

// GRS80楕円体（日本の測地系が使っている）
const SEMI_MAJOR = 6378137;
const FLATTENING = 1 / 298.257222101;
const SEMI_MINOR = SEMI_MAJOR * (1 - FLATTENING);

/** 2点間の距離（m）と、a から b への方位（度。北が0で時計回り）。Vincentyの逆解法 */
function inverse([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): { metres: number; azimuth: number } {
	const L = (lng2 - lng1) * RAD;
	const U1 = Math.atan((1 - FLATTENING) * Math.tan(lat1 * RAD));
	const U2 = Math.atan((1 - FLATTENING) * Math.tan(lat2 * RAD));
	const [sinU1, cosU1, sinU2, cosU2] = [Math.sin(U1), Math.cos(U1), Math.sin(U2), Math.cos(U2)];

	let lambda = L;
	for (let i = 0; i < 100; i++) {
		const [sinL, cosL] = [Math.sin(lambda), Math.cos(lambda)];
		const sinS = Math.hypot(cosU2 * sinL, cosU1 * sinU2 - sinU1 * cosU2 * cosL);
		if (sinS === 0) return { metres: 0, azimuth: 0 };
		const cosS = sinU1 * sinU2 + cosU1 * cosU2 * cosL;
		const sigma = Math.atan2(sinS, cosS);
		const sinA = (cosU1 * cosU2 * sinL) / sinS;
		const cos2A = 1 - sinA ** 2;
		const cos2M = cos2A === 0 ? 0 : cosS - (2 * sinU1 * sinU2) / cos2A;
		const C = (FLATTENING / 16) * cos2A * (4 + FLATTENING * (4 - 3 * cos2A));
		const previous = lambda;
		lambda =
			L +
			(1 - C) *
				FLATTENING *
				sinA *
				(sigma + C * sinS * (cos2M + C * cosS * (-1 + 2 * cos2M ** 2)));

		if (Math.abs(lambda - previous) < 1e-12) {
			const u2 = (cos2A * (SEMI_MAJOR ** 2 - SEMI_MINOR ** 2)) / SEMI_MINOR ** 2;
			const A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2)));
			const B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
			const delta =
				B *
				sinS *
				(cos2M +
					(B / 4) *
						(cosS * (-1 + 2 * cos2M ** 2) -
							(B / 6) * cos2M * (-3 + 4 * sinS ** 2) * (-3 + 4 * cos2M ** 2)));
			const azimuth = Math.atan2(cosU2 * sinL, cosU1 * sinU2 - sinU1 * cosU2 * cosL) / RAD;
			return { metres: SEMI_MINOR * A * (sigma - delta), azimuth: (azimuth + 360) % 360 };
		}
	}
	throw new Error("距離の計算が収束しませんでした");
}

export const distance = (a: LngLat, b: LngLat): number => inverse(a, b).metres;

/** a から b を見た方位（度。北が0で時計回り） */
export const bearing = (a: LngLat, b: LngLat): number => inverse(a, b).azimuth;

/** vertex から a と b を見たときに、間にはさまれる角（度。0〜180） */
export function angleAt(vertex: LngLat, a: LngLat, b: LngLat): number {
	const difference = Math.abs(bearing(vertex, a) - bearing(vertex, b));
	return difference > 180 ? 360 - difference : difference;
}

export function toMercator([lng, lat]: LngLat): Mercator {
	return [lng / 360 + 0.5, 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / (2 * Math.PI)];
}

export function fromMercator([x, y]: Mercator): LngLat {
	return [(x - 0.5) * 360, (2 * Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) - Math.PI / 2) / RAD];
}

/** a と b を結ぶ、地図上の直線の途中の点 */
export function along(a: LngLat, b: LngLat, k: number): LngLat {
	const [ax, ay] = toMercator(a);
	const [bx, by] = toMercator(b);
	return fromMercator([ax + (bx - ax) * k, ay + (by - ay) * k]);
}
