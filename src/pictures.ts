// 解説に出す写真と史料。国立国会図書館の画像は、同館の画像配信（IIIF）から直接読み込む
export interface Picture {
	src: string;
	large: string;
	/** 画像の縦横（px）。turn のときは、回す前の縦横 */
	size: readonly [number, number];
	alt: string;
	caption: string;
	credit: { text: string; url?: string };
	/** 横倒しで載っている図を、回して見せる角度 */
	turn?: 90 | -90;
	/** 縦長の頁は、上のほうだけ見せる（縦横の比） */
	peek?: number;
}

const photo = (name: string, taken: string, caption: string, alt: string): Picture => ({
	src: `./photos/${name}-s.webp`,
	large: `./photos/${name}.webp`,
	size: [4, 3],
	alt,
	caption,
	credit: { text: `${taken}撮影` },
});

interface Scan {
	book: { pid: number; title: string };
	/** 国立国会図書館デジタルコレクションのコマ番号 */
	frame: number;
	crop: readonly [number, number, number, number];
	caption: string;
	alt: string;
	turn?: 90 | -90;
	peek?: number;
}

const BOOKS = {
	report1902: { pid: 975686, title: "『測地学委員会報告』第1巻" },
	report1910: { pid: 975687, title: "『測地学委員会報告』第2巻" },
	history: { pid: 965769, title: "『陸地測量部沿革誌』" },
	atlas: { pid: 965770, title: "『陸地測量部沿革誌』附図" },
} as const;

export const ndlPage = (pid: number, frame: number) => `https://dl.ndl.go.jp/pid/${pid}/1/${frame}`;

function scan({ book, frame, crop, ...rest }: Scan): Picture {
	const width = crop[2];
	const image = (pixels: number) =>
		`https://dl.ndl.go.jp/api/iiif/${book.pid}/R${String(frame).padStart(7, "0")}/${crop.join()}/${Math.min(width, pixels)},/0/default.jpg`;
	return {
		...rest,
		src: image(860),
		large: image(2400),
		size: [width, crop[3]],
		credit: { text: `${book.title}（国立国会図書館ウェブサイトから転載）`, url: ndlPage(book.pid, frame) },
	};
}

export const PHOTOS = {
	view: photo(
		"view",
		"2022年5月",
		"鳶尾山から東を見る。谷の向こうの平らな土地が相模野で、正面が基線の北端の方角。",
		"山の木々の間から、遠くに広がる平野と街が見える",
	),
	north: photo(
		"north",
		"2022年5月",
		"北端（下溝村）。いまの相模原市南区にあり、砂利の中に標石の頭が見える。",
		"砂利を敷いた囲いの中の標石と、石碑",
	),
	south: photo(
		"south",
		"2022年5月",
		"南端（座間村）。いまの座間市ひばりが丘にある。",
		"草に囲まれた、基線の説明が刻まれた石碑",
	),
	tobio: photo("tobio", "2022年5月", "鳶尾山。4つの石に守られた、一等三角点の標石。", "草地の標石と、その奥の説明板"),
	nagatsuta: photo(
		"nagatsuta",
		"2022年5月",
		"長津田村。畑のはずれの標石から、南西を見る。右の奥の山は大山。",
		"畑の手前にある標石と、遠くの街並みと山",
	),
	renkoji: photo(
		"renkoji",
		"2022年5月",
		"連光寺村。いまの多摩市の天王森公園で、市内でいちばん高い所。",
		"木立の中の標石と、天王森公園の看板",
	),
	sengen: photo("sengen", "2022年12月", "浅間山（せんげんやま）。石の枠に囲まれた標石。", "落ち葉の中で、石の枠に囲まれた標石"),
	tanzawa: photo("tanzawa", "2017年5月", "丹沢山の頂上。標高は1,567m。", "霧の中に立つ、丹沢山と彫られた石碑"),
	kano: photo("kano", "2023年1月", "鹿野山。標石の周りを4つの石が守っている。", "冬の草地にある標石と説明板"),
	origin: photo(
		"origin",
		"2022年10月",
		"日本経緯度原点。港区麻布台にある。",
		"日本経緯度原点と彫られた平たい石と、説明の碑",
	),
} satisfies Record<string, Picture>;

export const SCANS = {
	mark: scan({
		book: BOOKS.report1902,
		frame: 7,
		crop: [1450, 690, 415, 705],
		caption: "端の点の断面図。標石に蓋石をかぶせ、周りをコンクリートで固めて、地面の約1m下に埋めている。",
		alt: "地面の下に埋めた標石、蓋石、混凝土、敷石の断面図",
	}),
	rod: scan({
		book: BOOKS.report1910,
		frame: 37,
		crop: [2280, 650, 580, 1270],
		turn: 90,
		caption: "ヒルガード式基線尺。鉄の竿は細長い木の箱に入っていて、2つの三脚で支える。",
		alt: "三脚2つに載った、細長い箱の図",
	}),
	work: scan({
		book: BOOKS.report1910,
		frame: 35,
		crop: [2300, 512, 1060, 728],
		caption: "1910年に相模野基線を測り直したときの写真。同じ形の竿を使っている。長い天幕の下に、三脚と人が並ぶ。",
		alt: "平原に長くのびた天幕と、その下で働く人たちの古い写真",
	}),
	order: scan({
		book: BOOKS.history,
		frame: 39,
		crop: [600, 560, 660, 1900],
		peek: 1.15,
		caption: "1883年の計画書。中ほどの行の頭に「第一増大長津田村」とある。",
		alt: "縦書きの活字で組まれた、明治16年の作業計画の頁",
	}),
	atlas: scan({
		book: BOOKS.atlas,
		frame: 22,
		crop: [1175, 0, 1050, 1000],
		turn: -90,
		caption: "一等三角測量一覧図の関東のあたり。「16–24」は明治16年から24年に測った網、という意味。",
		alt: "細かい三角形が関東から東北へ連なる古い図に、数字が書き込まれている",
	}),
} satisfies Record<string, Picture>;
