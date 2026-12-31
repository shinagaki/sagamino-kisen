import "@fontsource/shippori-mincho-b1/500.css";
import "@fontsource/shippori-mincho-b1/700.css";
import "./style.css";
import { between, screenOf, type Camera, type Size } from "./camera";
import { h } from "./dom";
import { createGuide } from "./guide";
import { createMap, MEIJI_MIN_ZOOM, setGround } from "./map";
import { draw } from "./overlay";
import { createLoop, Player } from "./player";
import { STORY } from "./story";
import { FONT_FAMILY } from "./theme";
import { DURATION, frameAt, isNarrow, SCENES, stageOf, type Frame } from "./timeline";

/** 離れた場面へ移るときや、自由に動かした地図から戻るときに、カメラをつなぐ秒数 */
const RETURN_SECONDS = 0.8;
const TITLE = -1;

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const overlay = element<HTMLCanvasElement>("overlay");
const context = overlay.getContext("2d")!;
const beginButton = element("begin");
const backButton = element<HTMLButtonElement>("back");
const replayButton = element<HTMLButtonElement>("replay");
const nextButton = element<HTMLButtonElement>("next");
const nextTitle = nextButton.querySelector("span")!;
const groundButton = element("ground");
const returnButton = element("return");
const about = element<HTMLDialogElement>("about");
const viewer = element<HTMLDialogElement>("viewer");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const player = new Player(DURATION);
const pause = () => {
	player.pause();
	showControls();
};
const guide = createGuide(element("story"), viewer, pause);
let size: Size = { width: innerWidth, height: innerHeight };
/** いまの場面。時刻が場面の境目にあるときは、時刻からは決まらないので別に持つ */
let scene = TITLE;
let frame: Frame = frameAt(0, size);
/** 地図を自由に動かしていて、進行表のカメラから離れている */
let exploring = false;
let returning: { from: Camera; elapsed: number } | null = null;
/** 見る人が選んだ地面。場面を移ると、進行表の地面に戻る */
let chosenGround: boolean | null = null;
let shownGround = false;

const map = createMap(element("map"), frame.camera);
const mapCamera = (): Camera => {
	const { lng, lat } = map.getCenter();
	return { center: [lng, lat], zoom: map.getZoom() };
};

// ---- 画面を更新する ----

/** 進行表のとおりに地図を動かす。重ねる絵は、地図が描かれた直後の render で描く */
function show() {
	frame = frameAt(player.time, size);
	if (!exploring) {
		const k = returning ? returning.elapsed / RETURN_SECONDS : 1;
		const { center, zoom } = returning ? between(returning.from, frame.camera, k) : frame.camera;
		map.jumpTo({ center: [...center], zoom });
	}
	map.triggerRepaint();
	showGround();
	showControls();
}

function showGround() {
	const today = chosenGround ?? frame.today;
	groundButton.textContent = today ? "明治の地図にする" : "いまの地図にする";
	if (today === shownGround || !map.getLayer("today")) return;
	shownGround = today;
	setGround(map, today);
}

function showControls() {
	const { time, playing } = player;
	if (scene === TITLE) return;
	const { end } = SCENES[scene]!;
	const finished = time >= end;
	replayButton.textContent = playing ? "止める" : finished ? "もう一度" : "続ける";
	replayButton.hidden = calm.matches;
	nextButton.dataset.ready = String(finished);
	returnButton.hidden = !exploring;
	// 全国まで引くと明治の地図は無いので、見くらべるボタンもしまう
	groundButton.hidden = map.getZoom() < MEIJI_MIN_ZOOM && !shownGround;
}

function showScene() {
	const title = scene === TITLE;
	document.body.dataset.scene = title ? "title" : "map";
	history.replaceState(null, "", title ? location.pathname + location.search : `#${SCENES[scene]!.id}`);
	if (title) return;
	const next = SCENES[scene + 1];
	guide.show(SCENES[scene]!.id);
	nextTitle.textContent = next ? STORY[next.id].title : "最初から見る";
	if (next) guide.prepare(next.id);
	sceneButtons.forEach((button, i) => {
		button.toggleAttribute("data-seen", i <= scene);
		if (i === scene) button.setAttribute("aria-current", "step");
		else button.removeAttribute("aria-current");
	});
}

const loop = createLoop((seconds) => {
	if (returning) {
		returning.elapsed += seconds;
		if (returning.elapsed >= RETURN_SECONDS) returning = null;
	}
	player.advance(seconds);
	show();
	return player.playing || returning !== null;
});

map.on("load", showGround);
map.on("render", () => {
	const camera = mapCamera();
	draw(context, frame, {
		zoom: camera.zoom,
		latitude: camera.center[1],
		project: screenOf(camera, size),
		size,
		exploring,
	});
});

// ---- 操作 ----

/** 進行表のカメラへ、いまの地図の位置からなめらかに戻る */
function comeBack() {
	exploring = false;
	returning = calm.matches ? null : { from: mapCamera(), elapsed: 0 };
}

/** 場面へ移る。animate が false なら、動き終わった絵を見せる */
function enter(index: number, animate = !calm.matches) {
	const from = player.time;
	scene = index;
	chosenGround = null;
	const { start, end } = index === TITLE ? { start: 0, end: 0 } : SCENES[index]!;
	const time = animate ? start : end;
	if (exploring || time !== from) comeBack();
	player.pause();
	player.seek(time);
	if (animate) player.play(end);
	showScene();
	show();
	loop.wake();
}

const next = () => enter(scene + 1 < SCENES.length ? scene + 1 : TITLE, scene + 1 < SCENES.length && !calm.matches);
const back = () => enter(scene - 1, false);

function toggle() {
	const { start, end } = SCENES[scene]!;
	if (player.playing) {
		pause();
		return;
	}
	if (player.time >= end) {
		player.seek(start);
		comeBack();
	} else if (exploring) comeBack();
	player.play(end);
	loop.wake();
}

const sceneButtons = SCENES.map(({ id }, i) =>
	h("button", { type: "button", title: STORY[id].title, "aria-label": `${i + 1}. ${STORY[id].title}`, click: () => enter(i) }),
);
element("scenes").append(...sceneButtons);

beginButton.addEventListener("click", () => {
	enter(0);
	nextButton.focus({ preventScroll: true });
});
nextButton.addEventListener("click", next);
backButton.addEventListener("click", back);
replayButton.addEventListener("click", toggle);
returnButton.addEventListener("click", () => {
	comeBack();
	loop.wake();
	nextButton.focus({ preventScroll: true });
});
groundButton.addEventListener("click", () => {
	chosenGround = !shownGround;
	showGround();
});
element("open-about").addEventListener("click", () => {
	pause();
	about.showModal();
});

addEventListener("keydown", (event) => {
	const target = event.target as HTMLElement;
	if (about.open || viewer.open || target.closest("input") || event.ctrlKey || event.altKey || event.metaKey) return;
	if (event.key === "ArrowRight") next();
	else if (event.key === "ArrowLeft" && scene > TITLE) back();
	else if (event.key === " " && scene > TITLE && !calm.matches && !target.closest("button, a")) toggle();
	else return;
	event.preventDefault();
});

// 手で地図を動かしたら、動きを止めて自由に見て回れるようにする。
// 動いている間は毎フレーム jumpTo しているので zoomstart が届かないことがあり、元の操作も直接見る
function explore() {
	if (scene === TITLE) return;
	exploring = true;
	returning = null;
	pause();
}
map.on("dragstart", explore);
map.on("wheel", explore);
map.on("dblclick", explore);
map.on("touchstart", ({ points }) => {
	if (points.length > 1) explore();
});

// ---- 大きさと文字 ----

function resize() {
	size = { width: innerWidth, height: innerHeight };
	const ratio = Math.min(2, devicePixelRatio);
	overlay.width = Math.round(size.width * ratio);
	overlay.height = Math.round(size.height * ratio);
	context.setTransform(ratio, 0, 0, ratio, 0, 0);
	const { left, bottom } = stageOf(size);
	document.body.dataset.layout = isNarrow(size) ? "sheet" : "side";
	document.body.style.setProperty("--panel-width", `${left}px`);
	document.body.style.setProperty("--panel-height", `${size.height - bottom}px`);
	show();
}
addEventListener("resize", resize);
resize();

/** URLの #場面 から始める */
function enterFromUrl() {
	const index = SCENES.findIndex(({ id }) => location.hash === `#${id}`);
	if (index >= 0 && index !== scene) enter(index);
}
addEventListener("hashchange", enterFromUrl);
enterFromUrl();

// canvasの文字は自動では描き直されないので、フォントが届いてから描き直す
const letters = SCENES.flatMap(({ end }) => frameAt(end, size).lights.map(({ label }) => label)).join("");
void Promise.all([
	document.fonts.load(`500 16px ${FONT_FAMILY}`, `${letters}相模野もう一度、確かめる0123456789°`),
	document.fonts.load(`700 56px ${FONT_FAMILY}`, "0123456789.,kmABC年相模野"),
]).then(() => map.triggerRepaint());
