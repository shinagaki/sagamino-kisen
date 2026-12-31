// 全国の三角網（src/data/network.json）を作る。
// 元データは tri-japan プロジェクトの triangulation-historical-animation/data/processed/ にある。
//
//   node scripts/build-network.mjs <triangulation-edges.json> <triangulation_points_light.geojson>
import { readFileSync, writeFileSync } from "node:fs";

// 網ごとの測量年度。『陸地測量部沿革誌』附図（1922年）の「一等三角測量一覧図」に書き込まれた数字を西暦に直した
// https://dl.ndl.go.jp/pid/965770/1/22 と https://dl.ndl.go.jp/pid/965770/1/23
const NETWORKS = [
	["武遠", 1883, 1891],
	["三丹", 1885, 1888],
	["摂讃", 1886, 1888],
	["丹伯", 1887, 1889],
	["阿筑", 1890, 1893],
	["筑隅", 1892, 1894],
	["常羽", 1893, 1894],
	["美信", 1895, 1897],
	["羽越", 1898, 1899],
	["奥羽", 1900, 1901],
	["奥石", 1902, 1904],
	["石根", 1903, 1908],
	["石北", 1908, 1909],
	["隅仲", 1912, 1913],
];

const [edgesPath, pointsPath] = process.argv.slice(2);
if (!edgesPath || !pointsPath) {
	console.error("使い方: node scripts/build-network.mjs <edges.json> <points.geojson>");
	process.exit(1);
}

const { edges } = JSON.parse(readFileSync(edgesPath, "utf8"));
const { features } = JSON.parse(readFileSync(pointsPath, "utf8"));
const byCode = new Map(features.map((f) => [f.properties.code, f]));

const codes = [...new Set(edges.flatMap((e) => e.vertex_codes))].sort();
const indexOf = new Map(codes.map((code, i) => [code, i]));

// 隣り合う三角網が共有する辺は、元データに2回出てくる。先に測ったほうの網の1本にする
const unique = new Map();
for (const { vertex_codes, network } of edges) {
	const net = NETWORKS.findIndex(([name]) => `${name}三角網` === network);
	if (net < 0) throw new Error(`知らない網: ${network}`);
	const pair = vertex_codes.map((code) => indexOf.get(code)).sort((a, b) => a - b);
	const known = unique.get(pair.join());
	if (!known || net < known[2]) unique.set(pair.join(), [...pair, net]);
}

const points = codes.map((code) => {
	const { geometry, properties } = byCode.get(code);
	return [code, properties.name, ...geometry.coordinates];
});
const lines = [...unique.values()].sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]);

const out = new URL("../src/data/network.json", import.meta.url);
writeFileSync(out, `${JSON.stringify({ networks: NETWORKS, points, edges: lines })}\n`);
console.log(`網 ${NETWORKS.length} / 点 ${points.length} / 辺 ${lines.length}`);
