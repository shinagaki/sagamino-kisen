import { addProtocol, Map, setWorkerUrl, type ExpressionSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Camera } from "./camera";
import { loadTerrainTile, SEA_LEVEL, TERRAIN_MAX_ZOOM, TERRAIN_PROTOCOL, TERRAIN_TILES } from "./terrain";
import { GROUND } from "./theme";

setWorkerUrl(workerUrl);
addProtocol(TERRAIN_PROTOCOL, loadTerrainTile);

/** 明治の地図（迅速測図）を配っている範囲と、読み込む細かさの上限。共用のサーバーなので、必要なぶんだけにする */
const MEIJI_BOUNDS: [number, number, number, number] = [138.9, 34.85, 140.95, 36.65];
const MEIJI_MAX_ZOOM = 15;
const FADE_MILLISECONDS = 700;
/** 全国まで引くと切手のように小さくなるので、その前に消す */
export const MEIJI_MIN_ZOOM = 6.9;
const MEIJI_OPACITY: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], MEIJI_MIN_ZOOM, 0, 7.6, 0.92];

/** 夜の地形の上に、明治の地図を暗くして重ねる。いまの地図は、切り替えたときだけ読み込む */
export function createMap(container: HTMLElement, { center, zoom }: Camera): Map {
	const map = new Map({
		container,
		center: [...center],
		zoom,
		minZoom: 2.5,
		maxPitch: 0,
		dragRotate: false,
		pitchWithRotate: false,
		touchPitch: false,
		renderWorldCopies: false,
		// 出典は画面の下に、いつも見える形で書いている
		attributionControl: false,
		style: {
			version: 8,
			sources: {
				terrain: {
					type: "raster-dem",
					tiles: [TERRAIN_TILES],
					tileSize: 256,
					minzoom: 1,
					bounds: [122, 20, 154, 46],
					maxzoom: TERRAIN_MAX_ZOOM,
					encoding: "terrarium",
				},
				meiji: {
					type: "raster",
					tiles: ["https://boiledorange73.sakura.ne.jp/ws/tile/Kanto_Rapid-900913/{z}/{x}/{y}.png"],
					tileSize: 256,
					bounds: MEIJI_BOUNDS,
					minzoom: 8,
					maxzoom: MEIJI_MAX_ZOOM,
				},
				today: {
					type: "raster",
					tiles: ["https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png"],
					tileSize: 256,
					minzoom: 5,
					maxzoom: 18,
				},
			},
			layers: [
				{ id: "sea", type: "background", paint: { "background-color": GROUND.sea } },
				{
					id: "land",
					type: "color-relief",
					source: "terrain",
					paint: {
						"color-relief-color": [
							"interpolate",
							["linear"],
							["elevation"],
							SEA_LEVEL * 0.6,
							GROUND.sea,
							SEA_LEVEL * 0.3,
							GROUND.low,
							60,
							GROUND.low,
							2400,
							GROUND.high,
						],
					},
				},
				{
					id: "relief",
					type: "hillshade",
					source: "terrain",
					paint: {
						"hillshade-exaggeration": 0.55,
						"hillshade-shadow-color": GROUND.shadow,
						"hillshade-highlight-color": GROUND.light,
						"hillshade-accent-color": GROUND.shadow,
					},
				},
				{
					id: "meiji",
					type: "raster",
					source: "meiji",
					minzoom: MEIJI_MIN_ZOOM,
					paint: {
						"raster-opacity": MEIJI_OPACITY,
						"raster-opacity-transition": { duration: FADE_MILLISECONDS },
						"raster-brightness-max": 0.55,
						"raster-contrast": 0.2,
						"raster-saturation": -0.28,
						"raster-fade-duration": 200,
					},
				},
				{
					id: "today",
					type: "raster",
					source: "today",
					layout: { visibility: "none" },
					paint: {
						"raster-opacity": 0,
						"raster-opacity-transition": { duration: FADE_MILLISECONDS },
						"raster-brightness-max": 0.6,
						"raster-saturation": -0.6,
					},
				},
			],
		},
	});
	map.touchZoomRotate.disableRotation();
	map.keyboard.disableRotation();
	return map;
}

/** 地面を、明治の地図といまの地図で切り替える */
export function setGround(map: Map, today: boolean) {
	if (today) map.setLayoutProperty("today", "visibility", "visible");
	map.setPaintProperty("today", "raster-opacity", today ? 0.92 : 0);
	map.setPaintProperty("meiji", "raster-opacity", today ? 0 : MEIJI_OPACITY);
}
