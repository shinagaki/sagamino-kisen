import type { Tone } from "./timeline";

/** 夜の地形。CSS側の --ground などと同じ値 */
export const GROUND = {
	sea: "#0b1c26",
	low: "#1c3436",
	high: "#3a5450",
	shadow: "#07141a",
	light: "#7f9a8c",
} as const;

/** 朱から、灯りの色、紙の色へ。線が大きくなるほど明るい */
export const TONES: Record<Tone, string> = {
	baseline: "#ff5a36",
	first: "#ff9347",
	second: "#ffc665",
	third: "#fdeec9",
	origin: "#fdeec9",
	japan: "#fdeec9",
};

export const PAPER = "#f3ead2";

/** 竿を入れる木の箱 */
export const WOOD = "#c79a63";

export const FONT_FAMILY = '"Shippori Mincho B1", "Hiragino Mincho ProN", "Yu Mincho", serif';
