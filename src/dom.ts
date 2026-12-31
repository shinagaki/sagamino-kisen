type Child = Node | string | null;
type Props = Record<string, string | number | boolean | ((event: Event) => void)>;

const SVG = "http://www.w3.org/2000/svg";

function build<T extends Element>(node: T, props: Props, children: Child[]): T {
	for (const [name, value] of Object.entries(props)) {
		if (typeof value === "function") node.addEventListener(name, value);
		else if (value !== false) node.setAttribute(name, value === true ? "" : String(value));
	}
	node.append(...children.filter((child) => child !== null));
	return node;
}

/** 要素を1つ作る。関数を渡した属性は、その名前のイベントになる */
export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]) =>
	build(document.createElement(tag), props, children);

export const svg = <K extends keyof SVGElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]) =>
	build(document.createElementNS(SVG, tag), props, children);
