// 1辺の長さと角度だけから、第一増大の長さを求める。当時と同じ考え方の計算
import { BASELINE_METRES, NORTH, POINTS, SOUTH, type SurveyPoint } from "./data/points";
import { angleAt } from "./geo";

const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180);

/** 基線の両端から1点をねらった三角形 */
function triangle(apex: SurveyPoint) {
	const north = angleAt(NORTH.at, SOUTH.at, apex.at);
	const south = angleAt(SOUTH.at, NORTH.at, apex.at);
	const top = 180 - north - south;
	// 正弦定理：向かい合う辺と角の比は、どこでも同じ
	return { north, south, top, fromNorth: (BASELINE_METRES * sin(south)) / sin(top) };
}

export function solveFirst() {
	const west = triangle(POINTS.tobio);
	const east = triangle(POINTS.nagatsuta);
	const between = west.north + east.north;
	const [a, b] = [west.fromNorth, east.fromNorth];
	// 余弦定理：2辺とその間の角から、残りの1辺を出す
	const metres = Math.sqrt(a ** 2 + b ** 2 - 2 * a * b * cos(between));
	return { west, east, between, metres };
}
