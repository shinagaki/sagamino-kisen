import type { LngLat } from "../geo";

export interface SurveyPoint {
	/** 国土地理院の基準点コード */
	code: string;
	name: string;
	at: LngLat;
}

// 座標は国土地理院「基準点成果等閲覧サービス」の一等三角点（2025年6月に取得）。
// 日本経緯度原点は、同院が公表している値。
export const POINTS = {
	shimomizo: { code: "TR15339233201", name: "下溝村", at: [139.40642669, 35.53126161] },
	zama: { code: "TR15339138401", name: "座間村", at: [139.4342655, 35.49018819] },
	tobio: { code: "TR15339220501", name: "鳶尾山", at: [139.32484683, 35.50449697] },
	nagatsuta: { code: "TR15339231801", name: "長津田村", at: [139.48358522, 35.51175019] },
	renkoji: { code: "TR15339335701", name: "連光寺村", at: [139.46506206, 35.63075533] },
	sengen: { code: "TR15239728401", name: "浅間山", at: [139.31234214, 35.32212736] },
	tanzawa: { code: "TR15339116301", name: "丹沢山", at: [139.16267992, 35.47429311] },
	kano: { code: "TR15239770601", name: "鹿野山", at: [139.95573508, 35.25498164] },
	origin: { code: "TRG5339358901", name: "日本経緯度原点", at: [139.74135747, 35.65809922] },
} as const satisfies Record<string, SurveyPoint>;

/** 基線の両端 */
export const SOUTH: SurveyPoint = POINTS.zama;
export const NORTH: SurveyPoint = POINTS.shimomizo;

/**
 * 1882年に測った3つの区間（m、平均海面の上での長さ）と、確からしい誤差（mm）、測った回数。
 * 『測地学委員会報告』第1巻「明治三十五年 相模野基線測量」p.2
 */
export const SECTIONS = [
	{ from: "南端", to: "第一中間点", metres: 1597.5432, error: 0.99, times: 3 },
	{ from: "第一中間点", to: "第二中間点", metres: 1867.5336, error: 1.23, times: 2 },
	{ from: "第二中間点", to: "北端", metres: 1744.8928, error: 1.1, times: 2 },
] as const;

/** 1882年に実測された基線の長さ（m） */
export const BASELINE_METRES = 5209.9696;
/** 全長の誤差（mm） */
export const BASELINE_ERROR = 3.07;

/** ヒルガード式基線尺の、鉄の竿1本の長さ（m） */
export const ROD_METRES = 4;
