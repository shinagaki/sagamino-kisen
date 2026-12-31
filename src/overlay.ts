// 地図の上に重ねる絵。Frame をそのまま描くだけで、時間のことは知らない
import { worldSize, type Project, type Size } from "./camera";
import { BASELINE_METRES, NORTH, POINTS, ROD_METRES, SOUTH } from "./data/points";
import { along } from "./geo";
import { LAST_YEAR, NETWORK } from "./network";
import { FONT_FAMILY, GROUND, PAPER, TONES, WOOD } from "./theme";
import { isNarrow, stageOf, type Angle, type Frame, type Light, type Line, type Measure } from "./timeline";

type Context = CanvasRenderingContext2D;
type Point = readonly [number, number];

const EARTH_CIRCUMFERENCE = 40075016.68;
/** 竿がこれより短く見えるときは、1本ずつ描かずに線にする */
const MIN_ROD_PIXELS = 5;
/** 自由に見て回るとき、これより寄ると全国の点の名前を出す */
const NAMES_ZOOM = 7.2;
const TURN = Math.PI * 2;

export interface View {
	zoom: number;
	latitude: number;
	project: Project;
	size: Size;
	/** 地図を自由に動かしているとき true */
	exploring: boolean;
}

export function draw(ctx: Context, frame: Frame, view: View) {
	ctx.clearRect(0, 0, view.size.width, view.size.height);
	ctx.lineCap = "round";
	ctx.lineJoin = "round";

	drawGrid(ctx, view);
	drawNetwork(ctx, frame, view);
	drawPlan(ctx, frame.plan, view);
	for (const line of frame.lines) drawCasing(ctx, line, view);
	for (const line of frame.lines) drawLine(ctx, line, view);
	drawTicks(ctx, frame, view);
	drawRods(ctx, frame, view);
	drawJourney(ctx, frame, view);
	// 狭い画面では、長さの数字が出たら角度を引っ込める
	const quiet = isNarrow(view.size) && frame.measure ? 1 - Math.min(1, frame.measure.progress * 4) : 1;
	for (const angle of frame.angles) drawAngle(ctx, { ...angle, opacity: angle.opacity * quiet }, view);
	for (const light of frame.lights) drawLight(ctx, light, view);
	drawLabels(ctx, frame, view);
	drawStops(ctx, frame, view);
	if (view.exploring) drawNames(ctx, frame, view);
	if (frame.measure) drawMeasure(ctx, frame.measure, frame.lines, view);
	drawBases(ctx, frame, view);
	drawYear(ctx, frame, view);
	drawPlace(ctx, frame, view);
	ctx.globalAlpha = 1;
}

const mix = ([ax, ay]: Point, [bx, by]: Point, k: number): Point => [ax + (bx - ax) * k, ay + (by - ay) * k];

const pixelsPerMetre = ({ zoom, latitude }: View) =>
	worldSize(zoom) / (EARTH_CIRCUMFERENCE * Math.cos((latitude * Math.PI) / 180));

const rodPixels = (view: View) => ROD_METRES * pixelsPerMetre(view);

/** 1m・10m・100m・1kmの方眼。地形が見えないほど寄ったときに、縮尺が動いていることを伝える */
function drawGrid(ctx: Context, view: View) {
	const presence = Math.min(1, Math.max(0, (view.zoom - 12.2) / 1.6));
	if (presence === 0) return;
	const { width, height } = view.size;
	const [ox, oy] = view.project(SOUTH.at);
	ctx.strokeStyle = GROUND.light;
	ctx.lineWidth = 1;
	for (const metres of [1, 10, 100, 1000]) {
		const step = metres * pixelsPerMetre(view);
		const density = Math.min(1, Math.max(0, (step - 22) / 130));
		if (density === 0) continue;
		ctx.globalAlpha = 0.24 * density * presence;
		ctx.beginPath();
		for (let x = ((ox % step) + step) % step; x < width; x += step) {
			ctx.moveTo(x, 0);
			ctx.lineTo(x, height);
		}
		for (let y = ((oy % step) + step) % step; y < height; y += step) {
			ctx.moveTo(0, y);
			ctx.lineTo(width, y);
		}
		ctx.stroke();
	}
}

function stroke(ctx: Context, a: Point, b: Point, width: number, alpha: number) {
	ctx.globalAlpha = alpha;
	ctx.lineWidth = width;
	ctx.beginPath();
	ctx.moveTo(...a);
	ctx.lineTo(...b);
	ctx.stroke();
}

/** 線の下に敷く暗いふち。古地図の細かい線や似た色の紙の上でも、測った線が沈まないようにする */
function drawCasing(ctx: Context, { from, to, progress, role, strength }: Line, { project }: View) {
	if (progress <= 0) return;
	const start = project(from);
	const tip = mix(start, project(to), progress);
	ctx.strokeStyle = GROUND.sea;
	const width = role === "long" ? 11 : 6;
	stroke(ctx, start, tip, width, 0.35 * strength);
	stroke(ctx, start, tip, width * 0.68, 0.7 * strength);
}

function drawLine(ctx: Context, { from, to, progress, tone, role, strength }: Line, { project }: View) {
	if (progress <= 0) return;
	const start = project(from);
	const tip = mix(start, project(to), progress);
	const long = role === "long";
	ctx.strokeStyle = TONES[tone];
	stroke(ctx, start, tip, long ? 4.5 : 2, strength);
	if (progress < 1) glow(ctx, tip, long ? 16 : 11, TONES[tone], 0.9);
}

function glow(ctx: Context, [x, y]: Point, radius: number, color: string, alpha: number) {
	const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
	gradient.addColorStop(0, "#fffaf0");
	gradient.addColorStop(0.18, color);
	gradient.addColorStop(1, `${color}00`);
	ctx.globalAlpha = alpha;
	ctx.fillStyle = gradient;
	ctx.beginPath();
	ctx.arc(x, y, radius, 0, TURN);
	ctx.fill();
}

// ---- 竿 ----

/** 南端から metres だけ進んだ所。aside は、線から横へ外れる量（竿1本の長さが1） */
function onBaseline({ project }: View, metres: number, aside = 0): Point {
	const start = project(SOUTH.at);
	const end = project(NORTH.at);
	const [x, y] = mix(start, end, metres / BASELINE_METRES);
	const away = (aside * ROD_METRES) / BASELINE_METRES;
	return [x - (end[1] - start[1]) * away, y + (end[0] - start[0]) * away];
}

/** まだ測っていない基線の予定線 */
function drawPlan(ctx: Context, opacity: number, view: View) {
	if (opacity <= 0) return;
	const [start, end] = [view.project(SOUTH.at), view.project(NORTH.at)];
	ctx.strokeStyle = GROUND.sea;
	stroke(ctx, start, end, 9, 0.75 * opacity);
	ctx.strokeStyle = TONES.baseline;
	ctx.setLineDash([7, 9]);
	stroke(ctx, start, end, 4, opacity);
	ctx.setLineDash([]);
}

/** 測り終えた線に、竿1本ごとの継ぎ目を入れる */
function drawTicks(ctx: Context, { lines }: Frame, view: View) {
	const line = lines.find(({ id }) => id === "baseline");
	const presence = Math.min(1, (rodPixels(view) - MIN_ROD_PIXELS) / 10);
	if (!line || presence <= 0) return;
	ctx.strokeStyle = TONES.baseline;
	const half = 5 / rodPixels(view);
	for (let metres = 0; metres <= line.progress * BASELINE_METRES + 0.01; metres += ROD_METRES) {
		stroke(ctx, onBaseline(view, metres, -half), onBaseline(view, metres, half), 1.5, presence);
	}
}

/** 木の箱に入った鉄の竿。両端だけ、鉄が箱から出ている */
function drawRods(ctx: Context, { rods, joints }: Frame, view: View) {
	const length = rodPixels(view);
	const tip = Math.min(9, length * 0.07) / length;
	const thick = Math.min(13, Math.max(5, length * 0.09));
	ctx.lineCap = "butt";
	for (const { name, metres, aside, opacity } of rods) {
		const at = (k: number) => onBaseline(view, metres + ROD_METRES * k, aside);
		ctx.strokeStyle = GROUND.sea;
		stroke(ctx, at(tip), at(1 - tip), thick + 3, opacity * 0.7);
		ctx.strokeStyle = WOOD;
		stroke(ctx, at(tip), at(1 - tip), thick, opacity);
		ctx.strokeStyle = TONES.baseline;
		stroke(ctx, at(0.005), at(0.995), Math.max(2, thick * 0.26), opacity);
		const side = (thick / 2 + 16) / length;
		write(ctx, name, onBaseline(view, metres + ROD_METRES / 2, aside + side), {
			size: 17,
			align: "center",
			alpha: opacity,
			weight: 700,
		});
	}
	ctx.lineCap = "round";
	for (const { metres, glow: strength, check } of joints) {
		const point = onBaseline(view, metres);
		if (strength > 0.02) glow(ctx, point, 10 + 20 * strength, TONES.second, strength);
		if (check === 0) continue;
		ctx.strokeStyle = PAPER;
		ctx.globalAlpha = check;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(...point, 24 - 6 * check, 0, TURN);
		ctx.stroke();
		const [x, y] = point;
		write(ctx, "もう一度、確かめる", [x - 32, y], { size: 15, align: "right", alpha: check });
	}
	if (rods.length === 1) {
		const [x, y] = onBaseline(view, ROD_METRES / 2, rods[0]!.aside - (thick / 2 + 18) / length);
		write(ctx, "4m", [x, y], { size: 24, align: "right", alpha: rods[0]!.opacity, weight: 700, color: TONES.baseline });
	}
}

// ---- 角度 ----

function drawAngle(ctx: Context, { at, sides, degrees, opacity }: Angle, { project, size: screen }: View) {
	const center = project(at);
	const [a, b] = sides.map((side) => {
		const [x, y] = project(side);
		return Math.atan2(y - center[1], x - center[0]);
	}) as [number, number];
	// 2辺の間の、180度より小さい側に弧を描く
	const sweep = ((b - a + Math.PI * 3) % TURN) - Math.PI;
	const narrow = isNarrow(screen);
	const radius = narrow ? 20 : 30;
	ctx.strokeStyle = PAPER;
	ctx.globalAlpha = opacity * 0.8;
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.arc(...center, radius, a, a + sweep, sweep < 0);
	ctx.stroke();
	const direction = a + sweep / 2;
	const x = center[0] + Math.cos(direction) * (radius + 20);
	const y = center[1] + Math.sin(direction) * (radius + 14);
	write(ctx, `${degrees.toFixed(1)}°`, [x, y], { size: narrow ? 12 : 14, align: "center", alpha: opacity });
}

// ---- 点 ----

function drawLight(ctx: Context, light: Light, view: View) {
	const [x, y] = view.project(light.at);
	if (light.glow > 0.01) drawFlare(ctx, [x, y], light.glow);

	// 三角点の地図記号（三角の中に点）。引いていくと、かたまりに見えないように小さくする
	const scale = Math.min(1, Math.max(0, (view.zoom - 5.8) / 2.6));
	if (scale === 0) return;
	const r = 6.5 * scale;
	ctx.globalAlpha = light.minor ? light.labelOpacity : 1;
	ctx.fillStyle = GROUND.sea;
	ctx.strokeStyle = PAPER;
	ctx.lineWidth = 1.4;
	if (!light.minor) {
		ctx.beginPath();
		ctx.moveTo(x, y - r);
		ctx.lineTo(x + r * 0.9, y + r * 0.6);
		ctx.lineTo(x - r * 0.9, y + r * 0.6);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	}
	ctx.fillStyle = PAPER;
	ctx.beginPath();
	ctx.arc(x, y, (light.minor ? 3 : 1.2) * scale, 0, TURN);
	ctx.fill();
}

const LABEL_SIZE = 16;

/** 点の名前。混み合う所では、あとから加わった大きな三角形の点を先に置き、ぶつかる名前は出さない */
function drawLabels(ctx: Context, { lights, journey }: Frame, view: View) {
	const placed: { left: number; right: number; y: number }[] = [];
	// 順番の札が点に重なるときは、そのぶん名前を離す
	const extra = 7 * journey.opacity;
	for (const light of [...lights].reverse()) {
		const alpha = view.exploring && view.zoom > NAMES_ZOOM ? 1 : light.labelOpacity;
		if (alpha <= 0) continue;
		const [x, y] = view.project(light.at);
		const [ax, ay] = view.project(light.awayFrom);
		const distance = Math.hypot(x - ax, y - ay) || 1;
		const [dx, dy] = [(x - ax) / distance, (y - ay) / distance];
		const align = Math.abs(dx) < 0.45 ? "center" : dx > 0 ? "left" : "right";
		const offsetX = align === "center" ? 0 : Math.sign(dx) * (14 + extra);
		const offsetY = align === "center" ? Math.sign(dy) * (22 + extra) : dy * 16;
		const place = keepInside(ctx, light.label, LABEL_SIZE, [x + offsetX, y + offsetY], align, view.size);
		const width = ctx.measureText(light.label).width;
		const left = place[0] - { left: 0, center: width / 2, right: width }[align];
		const box = { left, right: left + width, y: place[1] };
		const hit = placed.some(
			(other) => box.left < other.right && box.right > other.left && Math.abs(box.y - other.y) < LABEL_SIZE,
		);
		if (hit) continue;
		placed.push(box);
		write(ctx, light.label, place, { size: LABEL_SIZE, align, alpha });
	}
}

/** 視線が届いた瞬間の、鏡で日の光を返したような光 */
function drawFlare(ctx: Context, center: Point, strength: number) {
	glow(ctx, center, 18 + 46 * strength, TONES.second, strength);
	ctx.strokeStyle = "#fffaf0";
	const reach = 70 * strength;
	const [x, y] = center;
	stroke(ctx, [x - reach, y], [x + reach, y], 1, strength * 0.8);
	stroke(ctx, [x, y - reach], [x, y + reach], 1, strength * 0.8);
}

// ---- 人の歩いた順番 ----

function drawJourney(ctx: Context, { journey }: Frame, { project }: View) {
	if (journey.opacity <= 0) return;
	ctx.strokeStyle = PAPER;
	for (const { from, to, progress } of journey.legs) {
		if (progress === 0) continue;
		const start = project(from);
		const tip = mix(start, project(to), progress);
		ctx.setLineDash([9, 7]);
		stroke(ctx, start, tip, 2.25, journey.opacity);
		ctx.setLineDash([]);
		if (progress < 1) glow(ctx, tip, 14, PAPER, journey.opacity);
	}
}

/** 何番目に行ったかの札。点の名前とぶつからないように、点の真上に置く */
function drawStops(ctx: Context, { journey }: Frame, { project }: View) {
	const radius = 13;
	for (const { at, numbers, via } of journey.stops) {
		const [x, y] = project(at);
		if (via) write(ctx, via, [x + 8, y - 12], { size: 14, align: "left", alpha: journey.opacity });
		[...numbers].forEach((number, i) => {
			const center: Point = [x + (i - (numbers.length - 1) / 2) * (radius * 2 + 3), y];
			ctx.globalAlpha = journey.opacity;
			ctx.fillStyle = PAPER;
			ctx.strokeStyle = GROUND.sea;
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.arc(...center, radius, 0, TURN);
			ctx.fill();
			ctx.stroke();
			ctx.font = `700 17px ${FONT_FAMILY}`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillStyle = GROUND.sea;
			ctx.fillText(number, center[0], center[1] + 1);
		});
	}
}

// ---- 全国 ----

function drawNetwork(ctx: Context, { network }: Frame, { project, zoom, size }: View) {
	if (network.opacity <= 0) return;
	ctx.strokeStyle = TONES.japan;
	ctx.lineWidth = zoom > 7 ? 1.25 : 0.9;
	ctx.globalAlpha = 0.72 * network.opacity;
	ctx.beginPath();
	const tips: Point[] = [];
	for (const { from, to, year, span } of NETWORK.edges) {
		if (year >= network.year) break;
		const start = project(from);
		const progress = Math.min(1, (network.year - year) / span);
		const tip = mix(start, project(to), progress);
		ctx.moveTo(...start);
		ctx.lineTo(...tip);
		if (progress < 0.999 && isInside(tip, size)) tips.push(tip);
	}
	ctx.stroke();
	for (const tip of tips) glow(ctx, tip, 5, TONES.second, 0.9);
}

function drawNames(ctx: Context, { network }: Frame, view: View) {
	if (view.zoom < NAMES_ZOOM || network.opacity <= 0) return;
	const known = Object.values(POINTS).map(({ name }) => name as string);
	for (const { name, at, year } of NETWORK.points) {
		if (year === 0 || year > network.year || known.includes(name)) continue;
		const [x, y] = view.project(at);
		if (!isInside([x, y], view.size)) continue;
		ctx.globalAlpha = 1;
		ctx.fillStyle = PAPER;
		ctx.beginPath();
		ctx.arc(x, y, 2.4, 0, TURN);
		ctx.fill();
		write(ctx, name, [x, y - 13], { size: 13, align: "center", alpha: 0.9 });
	}
}

/** 各地の基線。測られた年に灯る */
function drawBases(ctx: Context, { network, bases }: Frame, view: View) {
	const alpha = network.label * Math.min(1, Math.max(0, 8 - view.zoom));
	if (alpha <= 0) return;
	const narrow = isNarrow(view.size);
	const size = narrow ? 11 : 15;
	const all = [
		{ base: { name: "相模野", year: 1882, at: along(SOUTH.at, NORTH.at, 0.5) }, glow: 0 },
		...bases,
	];
	for (const { base, glow: strength } of all) {
		const [x, y] = view.project(base.at);
		glow(ctx, [x, y], (narrow ? 6 : 9) + 22 * strength, TONES.baseline, alpha);
		// 日本海側は上、太平洋側は下に名前を置いて、線の束から離す
		const above = ABOVE.has(base.name);
		const align = base.name === "天神野" ? "right" : "center";
		const text = narrow ? base.name : `${base.name} ${base.year}`;
		const place: Point = [x + (align === "right" ? 8 : 0), y + (above ? -1 : 1) * (size + 3)];
		write(ctx, text, keepInside(ctx, text, size, place, align, view.size), { size, align, alpha });
	}
}
const ABOVE = new Set(["饗庭野", "天神野", "須坂", "鶴児平", "声問", "沖縄"]);

/** いま何年まで進んだか */
function drawYear(ctx: Context, { network }: Frame, { size }: View) {
	if (network.label <= 0) return;
	const stage = stageOf(size);
	const narrow = isNarrow(size);
	const year = Math.min(LAST_YEAR - 1, Math.floor(network.year));
	write(ctx, `${year}年`, [stage.left + (narrow ? 20 : 56), stage.top + (narrow ? 36 : 84)], {
		size: narrow ? 30 : 60,
		align: "left",
		alpha: network.label,
		weight: 700,
	});
}

/** 題字の画面で、これから向かう場所を示す */
function drawPlace(ctx: Context, { place }: Frame, { project }: View) {
	if (place <= 0) return;
	const [x, y] = project(NORTH.at);
	glow(ctx, [x, y], 26, TONES.baseline, place);
	write(ctx, "相模野", [x - 18, y - 22], { size: 22, align: "right", alpha: place, weight: 700 });
}

// ---- 数字と文字 ----

function drawMeasure(ctx: Context, measure: Measure, lines: readonly Line[], view: View) {
	const { from, to, progress, metres, tone, opacity } = measure;
	const start = view.project(from);
	const tip = mix(start, view.project(to), progress);
	const [digits, unit] = lengthText(metres, tone === "baseline");
	const size = isNarrow(view.size) ? (tone === "baseline" ? 29 : 36) : 56;
	const cell = digitWidth(ctx, size);
	const width = [...digits].reduce((sum, c) => sum + (isDigit(c) ? cell : cell * 0.5), 0) + size * 0.95;

	// 線の途中から直角の向き（右か上）へ、文字の箱が線にかからないだけ離す
	const length = Math.hypot(tip[0] - start[0], tip[1] - start[1]) || 1;
	const steep = Math.abs(tip[1] - start[1]) > Math.abs(tip[0] - start[0]);
	let [nx, ny] = [(tip[1] - start[1]) / length, -(tip[0] - start[0]) / length];
	if (steep ? nx < 0 : ny > 0) [nx, ny] = [-nx, -ny];
	const reach = (width / 2) * Math.abs(nx) + size * 0.42 * Math.abs(ny) + 12;
	const [mx, my] = mix(start, tip, tone === "baseline" ? 0.4 : 0.7);
	const stage = stageOf(view.size);
	let x = mx + nx * reach - width / 2;
	x = Math.max(stage.left + 20, Math.min(stage.right - 20 - width, x));
	let y = my + ny * reach;
	if (isNarrow(view.size) && !steep) {
		// 狭い画面の平たい菱形には数字の入る場所が無いので、菱形の上に出す
		const heights = lines.filter((line) => line.tone === tone).map(({ from }) => view.project(from)[1]);
		x = (view.size.width - width) / 2;
		y = Math.max(34, Math.min(...heights) - 56);
	}

	for (const c of digits) {
		const w = isDigit(c) ? cell : cell * 0.5;
		write(ctx, c, [x + w / 2, y], { size, align: "center", alpha: opacity, weight: 700, color: TONES[tone] });
		x += w;
	}
	write(ctx, unit, [x + size * 0.1, y + size * 0.13], {
		size: size * 0.46,
		align: "left",
		alpha: opacity,
		weight: 700,
		color: TONES[tone],
	});
}

export function lengthText(metres: number, measured: boolean): [string, string] {
	if (!measured) return [(metres / 1000).toFixed(1), "km"];
	const done = metres >= BASELINE_METRES;
	const digits = metres.toLocaleString("ja-JP", {
		minimumFractionDigits: done ? 2 : 0,
		maximumFractionDigits: done ? 2 : 0,
	});
	return [digits, "m"];
}

const isDigit = (c: string) => c >= "0" && c <= "9";

/** 数字の幅はばらばらなので、いちばん広いものにそろえて、数えている間に揺れないようにする */
function digitWidth(ctx: Context, size: number) {
	ctx.font = `700 ${size}px ${FONT_FAMILY}`;
	return Math.max(...[..."0123456789"].map((c) => ctx.measureText(c).width));
}

interface TextStyle {
	size: number;
	align: "left" | "center" | "right";
	alpha: number;
	weight?: number;
	color?: string;
}

function write(ctx: Context, text: string, [x, y]: Point, style: TextStyle) {
	const { size, align, alpha, weight = 500, color = PAPER } = style;
	ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
	ctx.textAlign = align;
	ctx.textBaseline = "middle";
	ctx.globalAlpha = alpha;
	ctx.strokeStyle = GROUND.sea;
	ctx.lineWidth = Math.max(3, size * 0.16);
	ctx.strokeText(text, x, y);
	ctx.fillStyle = color;
	ctx.fillText(text, x, y);
}

function keepInside(
	ctx: Context,
	text: string,
	size: number,
	[x, y]: Point,
	align: TextStyle["align"],
	screen: Size,
): Point {
	ctx.font = `500 ${size}px ${FONT_FAMILY}`;
	const w = ctx.measureText(text).width;
	const before = align === "left" ? 0 : align === "right" ? w : w / 2;
	const { left, right } = stageOf(screen);
	return [Math.max(left + 8 + before, Math.min(right - 8 - (w - before), x)), y];
}

const isInside = ([x, y]: Point, { width, height }: Size) => x > 0 && y > 0 && x < width && y < height;
