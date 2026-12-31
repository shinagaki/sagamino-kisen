/** データの無い所（海）に与える高さ（m）。陸のいちばん低い所より十分に低くする */
export const SEA_LEVEL = -64;

const NO_DATA = 2 ** 23;

/**
 * 国土地理院の標高タイルの画素を、MapLibreが読める形（terrarium）に書き換える。
 * 仕様: https://maps.gsi.go.jp/development/demtile.html
 */
export function gsiToTerrarium(pixels: Uint8ClampedArray): void {
	for (let i = 0; i < pixels.length; i += 4) {
		const x = pixels[i]! * 65536 + pixels[i + 1]! * 256 + pixels[i + 2]!;
		const metres = x === NO_DATA ? SEA_LEVEL : (x < NO_DATA ? x : x - 2 ** 24) / 100;
		const value = metres + 32768;
		const whole = Math.floor(value);
		pixels[i] = whole >> 8;
		pixels[i + 1] = whole & 255;
		pixels[i + 2] = Math.floor((value - whole) * 256);
		pixels[i + 3] = 255;
	}
}

const TILE_PIXELS = 256;
export const TERRAIN_PROTOCOL = "gsi-dem";
export const TERRAIN_TILES = `${TERRAIN_PROTOCOL}://https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png`;
export const TERRAIN_MAX_ZOOM = 14;

/** MapLibreの addProtocol に渡す読み込み関数 */
export async function loadTerrainTile({ url }: { url: string }, { signal }: AbortController) {
	const response = await fetch(url.slice(`${TERRAIN_PROTOCOL}://`.length), { signal });
	const canvas = new OffscreenCanvas(TILE_PIXELS, TILE_PIXELS);
	const context = canvas.getContext("2d", { willReadFrequently: true })!;
	if (response.ok) {
		const image = await createImageBitmap(await response.blob(), {
			colorSpaceConversion: "none",
			premultiplyAlpha: "none",
		});
		context.drawImage(image, 0, 0);
	} else if (response.status === 404) {
		// 沖合いにはタイルが無い。海として扱う
		context.fillStyle = "rgb(128 0 0)";
		context.fillRect(0, 0, TILE_PIXELS, TILE_PIXELS);
	} else {
		throw new Error(`標高タイルを読み込めませんでした（${response.status}）`);
	}
	const pixels = context.getImageData(0, 0, TILE_PIXELS, TILE_PIXELS);
	gsiToTerrarium(pixels.data);
	context.putImageData(pixels, 0, 0);
	return { data: await createImageBitmap(canvas) };
}
