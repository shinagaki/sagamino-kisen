import { defineConfig } from "vite";

export default defineConfig({
	// どのパスに置いても動くように、相対パスで出力する
	base: "./",
	build: {
		chunkSizeWarningLimit: 1200,
		// 小さなフォントをCSSに埋め込むと、使わない文字まで最初に読み込むことになる
		assetsInlineLimit: 0,
	},
});
