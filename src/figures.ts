// 解説の中の、写真ではない図と表
import { BASELINES } from "./data/baselines";
import { BASELINE_ERROR, BASELINE_METRES, SECTIONS } from "./data/points";
import { h, svg } from "./dom";
import { solveFirst } from "./solve";

const fixed = (value: number, digits: number) =>
	value.toLocaleString("ja-JP", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const km = (metres: number, digits = 2) => `${fixed(metres / 1000, digits)}km`;
const degrees = (value: number) => `${value.toFixed(1)}°`;

const caption = (text: string) => h("figcaption", {}, text);

// ---- 底辺を動かす三角形 ----

const LEFT = 62;
const RIGHT = 47;
const LONGEST = 6;
const PIXELS_PER_KM = 54;
const FLOOR = 262;
const MIDDLE = 192;

export function triangleFigure(): HTMLElement {
	const rad = Math.PI / 180;
	const top = 180 - LEFT - RIGHT;
	const corners = (base: number) => {
		const side = (base * Math.sin(RIGHT * rad)) / Math.sin(top * rad);
		const half = (base / 2) * PIXELS_PER_KM;
		return {
			side,
			left: MIDDLE - half,
			right: MIDDLE + half,
			x: MIDDLE - half + side * Math.cos(LEFT * rad) * PIXELS_PER_KM,
			y: FLOOR - side * Math.sin(LEFT * rad) * PIXELS_PER_KM,
		};
	};
	const outline = (base: number) => {
		const { left, right, x, y } = corners(base);
		return `M${left} ${FLOOR}L${x} ${y}L${right} ${FLOOR}Z`;
	};
	const shape = svg("path", { class: "sides" });
	const ground = svg("path", { class: "base" });
	const text = (extra = "") => svg("text", { class: extra });
	const [baseText, sideText, leftText, rightText] = [text("measured"), text(), text("angle"), text("angle")];
	const slider = h("input", {
		type: "range",
		min: 1.5,
		max: LONGEST,
		step: 0.1,
		value: 3,
		"aria-label": "底辺の長さ（km）",
		input: () => update(),
	});
	const place = (node: SVGTextElement, x: number, y: number, words: string) => {
		node.setAttribute("x", String(x));
		node.setAttribute("y", String(y));
		node.textContent = words;
	};
	const update = () => {
		const base = Number(slider.value);
		const { side, left, right, x, y } = corners(base);
		shape.setAttribute("d", outline(base));
		ground.setAttribute("d", `M${left} ${FLOOR}H${right}`);
		place(baseText, MIDDLE, FLOOR + 26, `底辺 ${base.toFixed(1)}km`);
		place(sideText, (left + x) / 2 - 10, (FLOOR + y) / 2, `${side.toFixed(1)}km`);
		place(leftText, left + 34, FLOOR - 10, `${LEFT}°`);
		place(rightText, right - 38, FLOOR - 10, `${RIGHT}°`);
		slider.setAttribute("aria-valuetext", `底辺${base.toFixed(1)}km、左の辺${side.toFixed(1)}km`);
	};
	const drawing = svg(
		"svg",
		{ viewBox: "0 0 384 300", role: "img", "aria-label": "両端の角度が62度と47度の三角形。底辺の長さを変えると、大きさだけが変わる" },
		...[2, 4, LONGEST].map((base) => svg("path", { class: "ghost", d: outline(base) })),
		shape,
		ground,
		baseText,
		sideText,
		leftText,
		rightText,
	);
	update();
	return h(
		"figure",
		{ class: "diagram" },
		drawing,
		slider,
		caption("つまみを動かすと、底辺の長さが変わります。角度は同じなのに、三角形の大きさは決まりません。"),
	);
}

// ---- 竿の先 ----

export function contactFigure(): HTMLElement {
	const label = (x: number, y: number, words: string, anchor = "middle") =>
		svg("text", { x, y, "text-anchor": anchor }, words);
	return h(
		"figure",
		{ class: "diagram" },
		svg(
			"svg",
			{ viewBox: "0 0 384 150", role: "img", "aria-label": "丸い端と平らな端が、1点で触れ合っている図" },
			svg("path", { class: "iron", d: "M0 52H150V98H0Z" }),
			svg("path", { class: "agate", d: "M150 52H168Q192 75 168 98H150Z" }),
			svg("path", { class: "agate", d: "M180 52H198V98H180Z" }),
			svg("path", { class: "iron", d: "M198 52H384V98H198Z" }),
			svg("circle", { class: "touch", cx: 180, cy: 75, r: 11 }),
			label(75, 81, "鉄の竿"),
			label(292, 81, "次の竿"),
			label(164, 34, "丸い端", "end"),
			label(196, 34, "平らな端", "start"),
			label(180, 132, "めのう"),
		),
		caption("竿の先。報告書の説明をもとに描いた図で、形の比率は正確ではありません。"),
	);
}

// ---- 3つの区間 ----

export function sectionsTable(): HTMLElement {
	return h(
		"table",
		{},
		h("caption", {}, "1882年に測った長さ"),
		h("thead", {}, h("tr", {}, ...["区間", "回数", "長さ"].map((name) => h("th", { scope: "col" }, name)))),
		h(
			"tbody",
			{},
			...SECTIONS.map(({ from, to, metres, error, times }) =>
				h(
					"tr",
					{},
					h("th", { scope: "row" }, `${from}〜${to}`),
					h("td", {}, `${times}回`),
					h("td", {}, `${fixed(metres, 4)}m`, h("small", {}, `誤差${error.toFixed(2)}mm`)),
				),
			),
		),
		h(
			"tfoot",
			{},
			h(
				"tr",
				{},
				h("th", { scope: "row", colspan: 2 }, "全長"),
				h("td", {}, `${fixed(BASELINE_METRES, 4)}m`, h("small", {}, `誤差${BASELINE_ERROR}mm`)),
			),
		),
	);
}

// ---- 14.4km を計算で出す ----

export function calculation(): HTMLElement {
	const { west, east, between, metres } = solveFirst();
	const step = (words: string, formula: string, answer: string) =>
		h("li", {}, h("p", {}, words), h("p", { class: "formula" }, formula, h("strong", {}, answer)));
	return h(
		"div",
		{ class: "calculation" },
		h(
			"ol",
			{},
			step(
				"鳶尾山の角度は、測らなくても出ます。三角形の角を足すと180°になるからです。",
				`180° − ${degrees(west.north)} − ${degrees(west.south)} = `,
				degrees(west.top),
			),
			step(
				"北端から鳶尾山まで。向かい合う辺と角の比がどれも同じになる、という正弦定理を使います。",
				`${km(BASELINE_METRES, 3)} × sin ${degrees(west.south)} ÷ sin ${degrees(west.top)} = `,
				km(west.fromNorth),
			),
			step(
				"北端から長津田村までも、同じように。",
				`${km(BASELINE_METRES, 3)} × sin ${degrees(east.south)} ÷ sin ${degrees(east.top)} = `,
				km(east.fromNorth),
			),
			step(
				`この2辺と、間の角度${degrees(between)}から、鳶尾山と長津田村の間が出ます。こちらは余弦定理です。`,
				`${km(west.fromNorth)}と${km(east.fromNorth)} → `,
				km(metres, 1),
			),
		),
		h("p", { class: "note" }, "角度は、いまの三角点の座標から計算した値です。1883年に観測された値ではありません。"),
	);
}

// ---- 人の歩いた順番 ----

export function journeyList(): HTMLElement {
	const stops = [
		["連光寺村", "4月20日に東京を出て、まず点の場所を選ぶ。"],
		["長津田村", "測量用のやぐらを建て始める。第一増大の点。"],
		["浅間山", "場所を選ぶ。第二増大の点。"],
		["鹿野山", "横須賀から船で木更津へ渡り、場所を選んでやぐらを建てる。第三増大の点。"],
		["連光寺村", "東京へ戻ったあと、5月中旬から角度を測り始める。"],
	] as const;
	return h(
		"ol",
		{ class: "journey" },
		...stops.map(([name, work]) => h("li", {}, h("strong", {}, name), h("p", {}, work))),
	);
}

// ---- 各地の基線 ----

export function baselinesTable(): HTMLElement {
	const rows = [{ name: "相模野", year: 1882, metres: BASELINE_METRES }, ...BASELINES];
	return h(
		"table",
		{ class: "compact" },
		h("caption", {}, "各地の基線"),
		h("thead", {}, h("tr", {}, ...["年", "基線", "長さ"].map((name) => h("th", { scope: "col" }, name)))),
		h(
			"tbody",
			{},
			...rows.map(({ name, year, metres }) =>
				h("tr", {}, h("td", {}, String(year)), h("th", { scope: "row" }, name), h("td", {}, km(metres))),
			),
		),
	);
}
