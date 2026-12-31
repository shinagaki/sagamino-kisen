// 解説のパネルと、写真を大きく見せる画面
import { h } from "./dom";
import type { Picture } from "./pictures";
import { STORY, type Block } from "./story";
import type { SceneId } from "./timeline";

function image({ src, size: [width, height], alt, turn, peek }: Picture, source = src): HTMLElement {
	const img = h("img", { src: source, alt, width, height, decoding: "async" });
	if (peek) {
		img.style.aspectRatio = String(peek);
		img.className = "peek";
	}
	if (!turn) return img;
	// 回したあとの大きさの枠を作り、その中で回す
	const frame = h("span", { class: "turned" }, img);
	frame.style.aspectRatio = `${height} / ${width}`;
	img.style.width = `${(width / height) * 100}%`;
	img.style.transform = `translate(-50%, -50%) rotate(${turn}deg)`;
	return frame;
}

const credit = ({ credit: { text, url } }: Picture) =>
	h("small", {}, url ? h("a", { href: url, target: "_blank", rel: "noopener" }, text) : text);

export function createGuide(root: HTMLElement, viewer: HTMLDialogElement, onOpen: () => void) {
	const enlarged = viewer.querySelector<HTMLElement>("figure")!;

	const open = (picture: Picture) => {
		const { size, turn } = picture;
		const [width, height] = turn ? [size[1], size[0]] : size;
		const picked = image({ ...picture, peek: undefined }, picture.large);
		// 縦と横の、先に画面へつかえるほうに合わせる
		enlarged.style.setProperty("--ratio", String(width / height));
		enlarged.replaceChildren(picked, h("figcaption", {}, picture.caption, credit(picture)));
		onOpen();
		viewer.showModal();
	};
	viewer.addEventListener("click", ({ target }) => {
		if (target === viewer) viewer.close();
	});
	viewer.addEventListener("close", () => enlarged.replaceChildren());

	const button = (picture: Picture) =>
		h("button", { type: "button", class: "enlarge", "aria-label": `${picture.alt}。大きく見る`, click: () => open(picture) }, image(picture));

	const render = (block: Block): HTMLElement => {
		if (typeof block === "string") return h("p", {}, block);
		if (typeof block === "function") return block();
		if ("url" in block) {
			return h("a", { class: "guidepost", href: block.url, target: "_blank", rel: "noopener" }, h("strong", {}, block.title), block.text);
		}
		if ("src" in block) {
			const tall = !block.turn && !block.peek && block.size[1] > block.size[0];
			return h("figure", { class: tall ? "tall" : "wide" }, button(block), h("figcaption", {}, block.caption, credit(block)));
		}
		// 小さく並べるときは、名前だけにする。説明は大きくしたときに読める
		return h(
			"div",
			{ class: "gallery" },
			...block.map((picture) => h("figure", {}, button(picture), h("figcaption", {}, picture.caption.split(/[（。、]/)[0]!))),
		);
	};

	return {
		show(id: SceneId) {
			const { title, blocks } = STORY[id];
			root.replaceChildren(h("h2", {}, title), ...blocks.map(render));
			root.scrollTop = 0;
		},
		/** 次の場面の画像を先に読んでおく */
		prepare(id: SceneId) {
			for (const block of STORY[id].blocks) {
				if (typeof block === "string" || typeof block === "function" || "url" in block) continue;
				for (const { src } of "src" in block ? [block] : block) new Image().src = src;
			}
		},
	};
}
