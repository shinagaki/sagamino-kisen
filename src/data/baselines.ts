import type { LngLat } from "../geo";

export interface Baseline {
	name: string;
	year: number;
	metres: number;
	at: LngLat;
}

// 相模野のあとに各地で測られた基線。年と長さは上西勝也「日本の測量史」の表（もとは大村齊の1927年の総覧）。
// 位置は、残っている端の三角点の座標から。三方原と沖縄は端の座標が分からず、おおよその位置。
export const BASELINES: readonly Baseline[] = [
	{ name: "三方原", year: 1883, metres: 10839.9757, at: [137.72, 34.79] },
	{ name: "饗庭野", year: 1885, metres: 3065.7239, at: [135.97708, 35.38805] },
	{ name: "西林村", year: 1887, metres: 2832.2124, at: [134.19206, 34.07256] },
	{ name: "天神野", year: 1888, metres: 3301.8051, at: [133.79462, 35.41771] },
	{ name: "久留米", year: 1889, metres: 3161.0071, at: [130.52639, 33.30069] },
	{ name: "笠野原", year: 1892, metres: 5875.5088, at: [130.86283, 31.38794] },
	{ name: "塩野原", year: 1894, metres: 5129.5872, at: [140.33038, 38.83217] },
	{ name: "須坂", year: 1896, metres: 3291.912, at: [138.32294, 36.67142] },
	{ name: "鶴児平", year: 1898, metres: 4006.0309, at: [141.13149, 40.71107] },
	{ name: "札幌", year: 1900, metres: 4539.7703, at: [141.34853, 43.09429] },
	{ name: "薫別", year: 1903, metres: 4069.8502, at: [145.03989, 43.79721] },
	{ name: "声問", year: 1908, metres: 2677.5035, at: [141.79177, 45.4042] },
	{ name: "沖縄", year: 1911, metres: 4151.6773, at: [127.75, 26.36] },
];
