import { fromMercator, toMercator, type LngLat } from "./geo";

export interface Size {
	width: number;
	height: number;
}
export interface Insets {
	top: number;
	right: number;
	bottom: number;
	left: number;
}
export interface Camera {
	center: LngLat;
	zoom: number;
}
export type Project = (at: LngLat) => [number, number];

/** MapLibreのズーム0で、世界の幅が512px */
const TILE_SIZE = 512;
const MAX_ZOOM = 21.5;

export const worldSize = (zoom: number) => TILE_SIZE * 2 ** zoom;

/** すべての点が、余白の内側に収まるカメラ */
export function fit(points: readonly LngLat[], size: Size, insets: Insets): Camera {
	const projected = points.map(toMercator);
	const xs = projected.map(([x]) => x);
	const ys = projected.map(([, y]) => y);
	const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	const innerWidth = Math.max(1, size.width - insets.left - insets.right);
	const innerHeight = Math.max(1, size.height - insets.top - insets.bottom);
	const world = Math.min(innerWidth / (maxX - minX), innerHeight / (maxY - minY));
	const zoom = Math.min(MAX_ZOOM, Math.log2(world / TILE_SIZE));

	// 余白が上下左右で違うぶん、中心をずらす
	const shiftX = (insets.right - insets.left) / 2 / worldSize(zoom);
	const shiftY = (insets.bottom - insets.top) / 2 / worldSize(zoom);
	return { center: fromMercator([(minX + maxX) / 2 + shiftX, (minY + maxY) / 2 + shiftY]), zoom };
}

/** 点が画面の (x, y) に来るカメラ */
export function pin(at: LngLat, [x, y]: readonly [number, number], zoom: number, size: Size): Camera {
	const world = worldSize(zoom);
	const [mx, my] = toMercator(at);
	return {
		center: fromMercator([mx - (x - size.width / 2) / world, my - (y - size.height / 2) / world]),
		zoom,
	};
}

/** ズームが k だけ進んだとき、見える範囲の広さ（実寸）がどこまで進んだか */
export function spread(a: Camera, b: Camera, k: number): number {
	if (Math.abs(a.zoom - b.zoom) < 1e-6) return k;
	const [from, to] = [2 ** -a.zoom, 2 ** -b.zoom];
	return (2 ** -(a.zoom + (b.zoom - a.zoom) * k) - from) / (to - from);
}

/** 2つのカメラの間。動かない1点を中心に、まっすぐ引く（寄る） */
export function between(a: Camera, b: Camera, k: number): Camera {
	if (k <= 0) return a;
	if (k >= 1) return b;
	const s = spread(a, b, k);
	const [ax, ay] = toMercator(a.center);
	const [bx, by] = toMercator(b.center);
	return {
		center: fromMercator([ax + (bx - ax) * s, ay + (by - ay) * s]),
		zoom: a.zoom + (b.zoom - a.zoom) * k,
	};
}

/** 緯度経度を画面の位置（px）に変える関数 */
export function screenOf(camera: Camera, size: Size): Project {
	const world = worldSize(camera.zoom);
	const [cx, cy] = toMercator(camera.center);
	return (at) => {
		const [x, y] = toMercator(at);
		return [(x - cx) * world + size.width / 2, (y - cy) * world + size.height / 2];
	};
}
