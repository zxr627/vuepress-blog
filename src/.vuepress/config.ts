import { defineUserConfig } from "vuepress";
import { viteBundler } from "@vuepress/bundler-vite";
import { SHARE_CONFIG } from "vuepress-plugin-components";
import theme from "./theme.js";

export default defineUserConfig({
  base: "/",
  port: 7070,
  lang: "zh-CN",
  title: "Zxr's Blog",
  description: "Zxr's Blog",
  theme,
  bundler: viteBundler({
    viteOptions: {
      define: {
        __WECHAT_SHARE__: JSON.stringify({
          ...SHARE_CONFIG.qrcode,
          name: "微信扫码分享",
        }),
      },
    },
    vuePluginOptions: {},
  }),
  plugins: [
    {
      name: "poem-contributor",
      onInitialized: (app) => {
        const page = app.pages.find(
          (item) => item.filePathRelative === "Essays/Poem/CunYuMiao.md",
        );
        if (page?.data.git)
          page.data.git.contributors = [{ name: "郭狗", email: "", commits: 1 }];
      },
    },
  ],
  // Keep this manuscript in source without generating a public page.
  pagePatterns: ["**/*.md", "!.vuepress", "!node_modules", "!Essays/Poem/CunYuMiao.md"],
  shouldPrefetch: false,
});
