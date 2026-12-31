// 時刻 t（秒）から、画面の状態を1つに決める。
// 状態を持たないので、巻き戻しても、途中から始めても、同じ時刻なら同じ絵になる。
// 場面の終わりは次の場面の始まりとつながっていて、見る人が「次へ」を押すまでそこで止まる。
import { between, fit, pin, spread, type Camera, type Insets, type Size } from "./camera";
import { BASELINES, type Baseline } from "./data/baselines";
import { BASELINE_METRES, NORTH, POINTS, ROD_METRES, SECTIONS, SOUTH, type SurveyPoint } from "./data/points";
import { along, angleAt, distance, type LngLat } from "./geo";
import { FIRST_YEAR, LAST_YEAR } from "./network";

export type Tone = "baseline" | "first" | "second" | "third" | "origin" | "japan";

export interface Line {
	id: string;
	from: LngLat;
	to: LngLat;
	progress: number;
	tone: Tone;
	role: "sight" | "long";
	/** 0〜1。古い線ほど弱い */
	strength: number;
}
export interface Light {
	at: LngLat;
	label: string;
	/** 名前は、この点から離れる側に置く */
	awayFrom: LngLat;
	/** 0〜1。点に視線が届いた瞬間の光 */
	glow: number;
	labelOpacity: number;
	/** 途中の点など、三角点の記号を付けないもの */
	minor?: boolean;
}
export interface Angle {
	at: LngLat;
	sides: readonly [LngLat, LngLat];
	degrees: number;
	opacity: number;
}
export interface Measure {
	from: LngLat;
	to: LngLat;
	progress: number;
	metres: number;
	tone: Tone;
	opacity: number;
}
export interface Rod {
	name: string;
	/** 南端から、竿の後ろの端までの長さ（m） */
	metres: number;
	/** 線からどれだけ横へ外れているか（竿1本の長さが1） */
	aside: number;
	opacity: number;
}
export interface Joint {
	metres: number;
	glow: number;
	/** 合わせ目を確かめている間の、輪の濃さ */
	check: number;
}
export interface Leg {
	from: LngLat;
	to: LngLat;
	progress: number;
}
export interface Stop {
	at: LngLat;
	/** 何番目に行ったか。通っただけの町は空で、via に名前が入る */
	numbers: string;
	via?: string;
}
export interface Frame {
	camera: Camera;
	/** 0〜1。まだ測っていない基線の予定線 */
	plan: number;
	lines: Line[];
	lights: Light[];
	angles: Angle[];
	measure: Measure | null;
	rods: Rod[];
	joints: Joint[];
	/** 1883年の計画で、人が歩いた道のり */
	journey: { legs: Leg[]; stops: Stop[]; opacity: number };
	/** 全国の三角網が、どの年まで進んだか */
	network: { year: number; opacity: number; label: number };
	bases: { base: Baseline; glow: number }[];
	/** 0〜1。これから向かう「相模野」を示す灯り */
	place: number;
	/** 地面を、いまの地図にするか */
	today: boolean;
}

// ---- 場面の並び ----

const SCRIPT = [
	["why", 2.6],
	["field", 4.6],
	["marks", 3.6],
	["rod", 4.4],
	["lay", 10.6],
	["measure", 11],
	["aim", 5],
	["first", 3.6],
	["second", 7.4],
	["third", 7.4],
	["order", 10],
	["origin", 5],
	["japan", 24],
	["stones", 5.5],
] as const;

export type SceneId = (typeof SCRIPT)[number][0];
export interface Scene {
	id: SceneId;
	start: number;
	end: number;
}

export const SCENES: readonly Scene[] = SCRIPT.reduce<Scene[]>((scenes, [id, seconds]) => {
	const start = scenes.at(-1)?.end ?? 0;
	return [...scenes, { id, start, end: start + seconds }];
}, []);
export const DURATION = SCENES.at(-1)!.end;

const SCENE = Object.fromEntries(SCENES.map((scene) => [scene.id, scene])) as Record<SceneId, Scene>;

// ---- 動きの部品 ----

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** t が from から to へ進む間に、0から1へ */
const ramp = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const smooth = (k: number) => (1 - Math.cos(Math.PI * k)) / 2;
/** 届いた瞬間に光り、ゆっくり消える */
const flash = (t: number, at: number) => (t < at ? 0 : Math.exp(-(t - at) * 1.6));
/** from で現れ、to で消える */
const during = (t: number, from: number, to: number, fade = 0.6) => ramp(t, from, from + fade) * (1 - ramp(t, to, to + fade));

// ---- 菱形 ----

interface Rhombus {
	id: "first" | "second" | "third";
	/** もとになる線（短い対角線） */
	base: readonly [SurveyPoint, SurveyPoint];
	/** 両端からねらう2点（長い対角線） */
	apexes: readonly [SurveyPoint, SurveyPoint];
	/** 視線を出し始める時刻、対角線を引き始める時刻、主役でいる終わりの時刻 */
	aims: number;
	draws: number;
	ends: number;
	/** 点の名前を消す時刻 */
	forgets: number;
}

const RHOMBI: readonly Rhombus[] = [
	{
		id: "first",
		base: [NORTH, SOUTH],
		apexes: [POINTS.tobio, POINTS.nagatsuta],
		aims: SCENE.aim.start + 0.7,
		draws: SCENE.first.start + 0.4,
		ends: SCENE.first.end,
		forgets: SCENE.second.end,
	},
	{
		id: "second",
		base: [POINTS.tobio, POINTS.nagatsuta],
		apexes: [POINTS.renkoji, POINTS.sengen],
		aims: SCENE.second.start + 0.7,
		draws: SCENE.second.start + 3.8,
		ends: SCENE.second.end,
		forgets: SCENE.third.end,
	},
	{
		id: "third",
		base: [POINTS.renkoji, POINTS.sengen],
		apexes: [POINTS.tanzawa, POINTS.kano],
		aims: SCENE.third.start + 0.7,
		draws: SCENE.third.start + 3.8,
		ends: SCENE.third.end,
		forgets: SCENE.origin.end,
	},
];

const SIGHT_SECONDS = 1.4;
const SECOND_APEX_DELAY = 1.3;
const DIAGONAL_SECONDS = 2.4;
const PULL_BACK = 3.6;

const middle = (a: SurveyPoint, b: SurveyPoint) => along(a.at, b.at, 0.5);

/** 途中の場面では古い点の名前を隠し、最後にもう一度ぜんぶ出す */
const nameLife = (t: number, forgets: number) =>
	Math.max(1 - ramp(t, forgets, forgets + 0.7), ramp(t, SCENE.stones.start + 2, SCENE.stones.start + 3.5));

/** 人の歩いた順番を見せる間と、全国を見せる間は、計算の線を引っ込める */
const quietness = (t: number) => 1 - 0.7 * during(t, SCENE.order.start, SCENE.order.end);

function drawRhombus({ id, base, apexes, aims, draws, ends, forgets }: Rhombus, t: number, frame: Frame) {
	if (t < aims) return;
	const age = ramp(t, ends, ends + 1.5);

	apexes.forEach((apex, i) => {
		const from = aims + i * SECOND_APEX_DELAY;
		const to = from + SIGHT_SECONDS;
		base.forEach((end, j) => {
			frame.lines.push({
				id: `${id}-sight-${i * 2 + j}`,
				from: end.at,
				to: apex.at,
				progress: smooth(ramp(t, from, to)),
				tone: id,
				role: "sight",
				strength: (1 - 0.55 * age) * quietness(t),
			});
			const other = base[1 - j]!;
			const opacity = during(t, from, ends, 0.5);
			if (opacity > 0) {
				frame.angles.push({
					at: end.at,
					sides: [other.at, apex.at],
					degrees: angleAt(end.at, other.at, apex.at),
					opacity,
				});
			}
		});
		if (t >= to) {
			frame.lights.push({
				at: apex.at,
				label: apex.name,
				awayFrom: middle(...base),
				glow: flash(t, to),
				labelOpacity: nameLife(t, forgets),
			});
		}
	});

	const progress = smooth(ramp(t, draws, draws + DIAGONAL_SECONDS));
	if (progress === 0) return;
	const [a, b] = apexes;
	frame.lines.push({
		id: `${id}-diagonal`,
		from: a.at,
		to: b.at,
		progress,
		tone: id,
		role: "long",
		strength: (1 - 0.3 * age) * quietness(t),
	});
	const opacity = 1 - ramp(t, ends, ends + 0.6);
	if (opacity > 0) {
		const metres = distance(a.at, b.at) * progress;
		frame.measure = { from: a.at, to: b.at, progress, metres, tone: id, opacity };
	}
}

// ---- 基線 ----

const onBaseline = (metres: number) => along(SOUTH.at, NORTH.at, metres / BASELINE_METRES);

const MARKS_AT = SCENE.marks.start + 2;
const FIRST_ROD = SCENE.rod.start + 2.8;
const HOP_SECONDS = 1.1;

/** 3本の竿（0・1・2）を、どの順でどこ（竿何本目の位置）へ置くか。2つ目以降の置き直しは、後ろから前へ送る動き */
const HOPS = [
	{ rod: 0, slot: 0, at: FIRST_ROD },
	{ rod: 1, slot: 1, at: SCENE.lay.start + 0.8 },
	{ rod: 2, slot: 2, at: SCENE.lay.start + 2.3 },
	{ rod: 0, slot: 3, at: SCENE.lay.start + 4.9 },
	{ rod: 1, slot: 4, at: SCENE.lay.start + 7.1 },
	{ rod: 2, slot: 5, at: SCENE.lay.start + 9.2 },
] as const;
/** 合わせ目（竿何本目の先か）を、もう一度確かめる時刻 */
const CHECKS = [
	{ slot: 1, at: SCENE.lay.start + 3.6 },
	{ slot: 2, at: SCENE.lay.start + 6.1 },
	{ slot: 3, at: SCENE.lay.start + 8.3 },
] as const;
const ROD_NAMES = ["A", "B", "C"];
export const BY_HAND_METRES = ROD_METRES * HOPS.length;

const STRETCH = [SCENE.measure.start + 0.6, SCENE.measure.end - 1.6] as const;

function measuredMetres(t: number): number {
	const laid = HOPS.findLastIndex(({ at }) => t >= at + HOP_SECONDS) + 1;
	if (laid < HOPS.length || t < STRETCH[0]) return laid * ROD_METRES;
	// 長さを一定の倍率でのばす。カメラも同じ倍率で引くので、線は画面の中でいつも同じ大きさに見える
	const stretched = BY_HAND_METRES * (BASELINE_METRES / BY_HAND_METRES) ** smooth(ramp(t, ...STRETCH));
	return Math.min(BASELINE_METRES, stretched);
}

function drawRods(t: number, frame: Frame) {
	const opacity = 1 - ramp(t, STRETCH[0], STRETCH[0] + 0.7);
	if (t < FIRST_ROD || opacity === 0) return;
	ROD_NAMES.forEach((name, i) => {
		const hops = HOPS.filter(({ rod, at }) => rod === i && t >= at);
		const hop = hops.at(-1);
		if (!hop) return;
		const k = smooth(ramp(t, hop.at, hop.at + HOP_SECONDS));
		const before = hops.at(-2);
		frame.rods.push({
			name,
			metres: ROD_METRES * (before ? before.slot + (hop.slot - before.slot) * k : hop.slot),
			aside: before ? 0.3 * Math.sin(Math.PI * k) : 0.5 * (1 - k),
			opacity: (before ? 1 : k) * opacity,
		});
	});
	HOPS.slice(1).forEach(({ slot, at }) => {
		const check = CHECKS.find((candidate) => candidate.slot === slot);
		frame.joints.push({
			metres: slot * ROD_METRES,
			glow: flash(t, at + HOP_SECONDS) * opacity,
			check: check ? during(t, check.at, check.at + 0.7, 0.25) : 0,
		});
	});
}

function drawBaseline(t: number, frame: Frame) {
	frame.plan = during(t, SCENE.field.start + 3, SCENE.measure.end - 1.6, 1);
	for (const [end, other, label] of [
		[SOUTH, NORTH, "南端（座間村）"],
		[NORTH, SOUTH, "北端（下溝村）"],
	] as const) {
		const at = MARKS_AT + (end === NORTH ? 0.7 : 0);
		if (t < at) continue;
		frame.lights.push({
			at: end.at,
			label,
			awayFrom: other.at,
			glow: flash(t, at),
			labelOpacity: nameLife(t, SCENE.first.end),
		});
	}

	const metres = measuredMetres(t);
	if (metres > 0) {
		const progress = metres / BASELINE_METRES;
		const age = ramp(t, SCENE.measure.end, SCENE.measure.end + 1.5);
		frame.lines.push({
			id: "baseline",
			from: SOUTH.at,
			to: NORTH.at,
			progress,
			tone: "baseline",
			role: "long",
			strength: (1 - 0.15 * age) * quietness(t),
		});
		const opacity = during(t, STRETCH[0], SCENE.measure.end);
		if (opacity > 0) {
			frame.measure = { from: SOUTH.at, to: NORTH.at, progress, metres, tone: "baseline", opacity };
		}
		let passed = 0;
		for (const { metres: length, to } of SECTIONS.slice(0, -1)) {
			passed += length;
			const labelOpacity = metres >= passed ? during(t, STRETCH[0], SCENE.measure.end) : 0;
			if (labelOpacity === 0) continue;
			const [lng, lat] = onBaseline(passed);
			frame.lights.push({ at: [lng, lat], label: to, awayFrom: [lng + 0.01, lat], glow: 0, labelOpacity, minor: true });
		}
	}
	drawRods(t, frame);
}

// ---- 人の歩いた順番 ----

// 『陸地測量部沿革誌』p.43–44 の計画。三角測量の点だけを拾い、水準測量の視察は省いた
const JOURNEY: readonly { at: LngLat; number?: string; via?: string }[] = [
	{ at: POINTS.renkoji.at, number: "1" },
	{ at: POINTS.nagatsuta.at, number: "2" },
	{ at: POINTS.sengen.at, number: "3" },
	{ at: [139.671, 35.283], via: "横須賀" },
	{ at: [139.917, 35.383], via: "木更津" },
	{ at: POINTS.kano.at, number: "4" },
	{ at: [139.767, 35.681], via: "東京" },
	{ at: POINTS.renkoji.at, number: "5" },
];
const JOURNEY_AT = [SCENE.order.start + 1, SCENE.order.end - 1.2] as const;

function drawJourney(t: number, frame: Frame) {
	const opacity = during(t, SCENE.order.start + 0.4, SCENE.order.end);
	if (opacity === 0) return;
	const legs = JOURNEY.slice(1).map(({ at }, i) => ({ from: JOURNEY[i]!.at, to: at }));
	const reached = ramp(t, ...JOURNEY_AT) * legs.length;
	const stops: Stop[] = [];
	JOURNEY.forEach(({ at, number = "", via }, i) => {
		if (i > reached) return;
		const known = stops.find((stop) => stop.at === at);
		if (known) known.numbers += number;
		else stops.push({ at, numbers: number, via });
	});
	frame.journey = {
		legs: legs.map((leg, i) => ({ ...leg, progress: smooth(clamp(reached - i)) })),
		stops,
		opacity,
	};
	for (const light of frame.lights) {
		if (stops.some(({ at }) => at === light.at)) light.labelOpacity = Math.max(light.labelOpacity, opacity);
	}
}

// ---- 東京と全国 ----

const ORIGIN_SIGHTS = [SCENE.origin.start + 1, SCENE.origin.start + 3.2] as const;
const YEARS = [SCENE.japan.start + 0.8, SCENE.japan.end - 1.2] as const;
const JAPAN_PULL_BACK = [SCENE.japan.start + 0.6, SCENE.japan.start + 9] as const;
const HOMEWARD = [SCENE.stones.start, SCENE.stones.start + 4] as const;

function drawOrigin(t: number, frame: Frame) {
	if (t < ORIGIN_SIGHTS[0]) return;
	const { tanzawa, kano, origin } = POINTS;
	[tanzawa, kano].forEach((point, i) => {
		frame.lines.push({
			id: `origin-sight-${i}`,
			from: point.at,
			to: origin.at,
			progress: smooth(ramp(t, ...ORIGIN_SIGHTS)),
			tone: "origin",
			role: "sight",
			strength: 1,
		});
	});
	if (t >= ORIGIN_SIGHTS[1]) {
		frame.lights.push({
			at: origin.at,
			label: origin.name,
			awayFrom: middle(tanzawa, kano),
			glow: flash(t, ORIGIN_SIGHTS[1]),
			labelOpacity: nameLife(t, SCENE.origin.end),
		});
	}
}

function drawJapan(t: number, frame: Frame) {
	const year = FIRST_YEAR + (LAST_YEAR - FIRST_YEAR) * ramp(t, ...YEARS);
	const leaving = ramp(t, ...HOMEWARD);
	if (t < SCENE.japan.start) return;
	frame.network = {
		year,
		opacity: 1 - 0.8 * leaving,
		label: during(t, SCENE.japan.start + 0.2, SCENE.japan.end),
	};
	const secondsPerYear = (YEARS[1] - YEARS[0]) / (LAST_YEAR - FIRST_YEAR);
	for (const base of BASELINES) {
		if (year < base.year + 0.5 || leaving === 1) continue;
		frame.bases.push({ base, glow: flash((year - base.year - 0.5) * secondsPerYear, 0) });
	}
}

// ---- カメラ ----

/** 全国を見渡すときに、画面に入れる範囲 */
const JAPAN: readonly LngLat[] = [
	[127, 25.9],
	[145.9, 45.6],
];
const PANEL_WIDTH = 440;
/** 狭い画面で、解説が下から占める割合 */
const PANEL_SHARE = 0.56;

export const isNarrow = ({ width, height }: Size) => width < 700 && height > width;

/** 解説に隠れない、地図の見える範囲（px） */
export function stageOf(size: Size) {
	return isNarrow(size)
		? { left: 0, right: size.width, top: 0, bottom: Math.round(size.height * (1 - PANEL_SHARE)) }
		: { left: Math.round(Math.min(PANEL_WIDTH, size.width * 0.46)), right: size.width, top: 0, bottom: size.height };
}

export function insetsFor(size: Size): Insets {
	const stage = stageOf(size);
	const width = stage.right - stage.left;
	const edge = Math.min(96, size.height * 0.17);
	const [side, top, bottom] = isNarrow(size) ? [width * 0.2, 76, 54] : [Math.min(120, width * 0.14), edge, edge];
	return { top, right: side, bottom: size.height - stage.bottom + bottom, left: stage.left + side };
}

/** 全国は縦に長いので、余白を詰めて大きく見せる */
function japanInsets(size: Size): Insets {
	const { left, bottom } = stageOf(size);
	return { top: 24, right: 24, bottom: size.height - bottom + 34, left: left + 24 };
}

/** 題字の画面。解説が無いので、画面いっぱいに置く。狭い画面では、縦書きの文の下に相模野が来るようにする */
function titleCamera(size: Size): Camera {
	const { renkoji, sengen, tanzawa, kano } = POINTS;
	const insets = { top: 84, right: 130, bottom: 200, left: 130 };
	if (!isNarrow(size)) return fit([renkoji.at, sengen.at, tanzawa.at, kano.at], size, insets);
	const { zoom } = fit([tanzawa.at, kano.at], size, { ...insets, left: 40, right: 40 });
	return pin(POINTS.shimomizo.at, [size.width * 0.36, size.height - 218], zoom, size);
}

function cameraAt(t: number, size: Size): Camera {
	const insets = insetsFor(size);
	const view = (points: readonly LngLat[]) => fit(points, size, insets);
	const [first, second, third] = RHOMBI.map(({ base, apexes }) => view([...base, ...apexes].map(({ at }) => at))) as [
		Camera,
		Camera,
		Camera,
	];
	const baseline = view([SOUTH.at, NORTH.at]);
	const ground = (metres: number) => view([SOUTH.at, onBaseline(metres)]);
	const origin = view([POINTS.renkoji, POINTS.sengen, POINTS.tanzawa, POINTS.kano, POINTS.origin].map(({ at }) => at));

	const scene = SCENES.find(({ end }) => t < end) ?? SCENES.at(-1)!;
	const u = t - scene.start;
	const move = (from: Camera, to: Camera, start: number, end: number) => between(from, to, smooth(ramp(u, start, end)));

	switch (scene.id) {
		case "why":
			return move(titleCamera(size), third, 0, 2.4);
		case "field":
			return move(third, first, 0, 3.2);
		case "marks":
			return move(first, baseline, 0, 2);
		case "rod":
			return move(baseline, ground(ROD_METRES), 0, 2.8);
		case "lay":
			return move(ground(ROD_METRES), ground(BY_HAND_METRES), 0, 1.6);
		case "measure":
			return ground(Math.max(BY_HAND_METRES, measuredMetres(t)));
		case "aim":
			return move(baseline, first, 0, PULL_BACK - 0.6);
		case "first":
			return first;
		case "second":
			return move(first, second, 0, PULL_BACK);
		case "third":
			return move(second, third, 0, PULL_BACK);
		case "order":
			return move(third, origin, 0, 1.4);
		case "origin":
			return origin;
		case "japan": {
			const japan = fit(JAPAN, size, japanInsets(size));
			// 初めはゆっくり引いて、東海から近畿へのびる網を見せる
			const k = smooth(ramp(t, ...JAPAN_PULL_BACK));
			return between(origin, japan, spread(origin, japan, k) * 0.35 + k * 0.65);
		}
		case "stones":
			return between(fit(JAPAN, size, japanInsets(size)), origin, smooth(ramp(t, ...HOMEWARD)));
	}
}

export function frameAt(t: number, size: Size): Frame {
	const frame: Frame = {
		camera: cameraAt(t, size),
		plan: 0,
		lines: [],
		lights: [],
		angles: [],
		measure: null,
		rods: [],
		joints: [],
		journey: { legs: [], stops: [], opacity: 0 },
		network: { year: 0, opacity: 0, label: 0 },
		bases: [],
		place: 1 - ramp(t, SCENE.field.start + 0.6, SCENE.field.start + 1.8),
		today: t >= SCENE.stones.start + 2.5,
	};
	drawBaseline(t, frame);
	for (const rhombus of RHOMBI) drawRhombus(rhombus, t, frame);
	drawOrigin(t, frame);
	drawJourney(t, frame);
	drawJapan(t, frame);
	return frame;
}
