import data from "./data/network.json";
import { POINTS } from "./data/points";
import type { LngLat } from "./geo";

export interface NetworkPoint {
	name: string;
	at: LngLat;
	/** 線が届く時期（西暦。小数は年の途中） */
	year: number;
}
export interface NetworkEdge {
	from: LngLat;
	to: LngLat;
	/** のび始める時期と、のびきるまでの年数 */
	year: number;
	span: number;
}

/** 相模野の菱形と全国の三角網が、つながっている点 */
const ROOTS: readonly string[] = [POINTS.tanzawa.code, POINTS.kano.code, POINTS.origin.code];

/**
 * 網を測った年は史料のとおり。
 * 網の中の細かい順番は分からないので、先に測られた網とつながる点から近い順に、その年の間でのばす
 */
function build() {
	const edges: NetworkEdge[] = [];
	const years = data.points.map(([code]) => (ROOTS.includes(code as string) ? 0 : Infinity));
	const at = data.points.map(([, , lng, lat]): LngLat => [lng as number, lat as number]);

	data.networks.forEach(([, first, last], net) => {
		const pairs = (data.edges as [number, number, number][]).filter(([, , n]) => n === net);
		const members = [...new Set(pairs.flatMap(([a, b]) => [a, b]))];
		const depths = new Map(members.map((i) => [i, years[i]! < Infinity ? 0 : Infinity]));
		for (let depth = 0, moved = true; moved; depth++) {
			moved = false;
			for (const [a, b] of pairs) {
				for (const [i, j] of [
					[a, b],
					[b, a],
				] as const) {
					if (depths.get(i) !== depth || depths.get(j) !== Infinity) continue;
					depths.set(j, depth + 1);
					moved = true;
				}
			}
		}
		const rings = Math.max(...depths.values()) + 1;
		const span = ((last as number) + 1 - (first as number)) / rings;
		for (const [a, b] of pairs) {
			const [from, to] = depths.get(a)! <= depths.get(b)! ? [a, b] : [b, a];
			edges.push({ from: at[from]!, to: at[to]!, year: (first as number) + depths.get(from)! * span, span });
		}
		for (const i of members) years[i] = Math.min(years[i]!, (first as number) + depths.get(i)! * span);
	});

	edges.sort((a, b) => a.year - b.year);
	const points = data.points.map(([, name], i): NetworkPoint => ({ name: name as string, at: at[i]!, year: years[i]! }));
	return { points, edges };
}

export const NETWORK = build();
/** 全国の一等三角網を測り始めた年と、測り終えた年の次の年 */
export const FIRST_YEAR = Math.min(...data.networks.map(([, first]) => first as number));
export const LAST_YEAR = Math.max(...data.networks.map(([, , last]) => last as number)) + 1;
