import { hopeTheme } from "vuepress-theme-hope";
import navbar from "./navbar.js";
import sidebar from "./sidebar.js";

const hostname = "https://zxroo.top/";
const avatar = "assets/theme/logo.jpg";

export default hopeTheme({
  hostname,
   
  // author: {
  //   name: "Zhaoxr",
  //   url: "https://github.com/zxr627",
  // },

  // 'Author',

  // 文章加密
  encrypt: {
    config: {
      // "/Database/Basic/": ["1234", "5678"],
      // "/Essays/": ["1234", "5678"],
    },
  },


  pageInfo: ['Date', 'Original', 'Word', 'ReadingTime', 'PageView', 'Category', 'Tag'],

  iconAssets: [
    "//at.alicdn.com/t/c/font_4010207_lnf1z756n8m.css",
  ],
  iconPrefix: "iconfont icon-",

  // logo: "/ ", //导航栏logo
  // logoDark: "/ ", //黑夜模式导航栏logo
  // hotReload: true,  // 开发模式下是否启动热更新，显示所有更改并重新渲染
  docsDir: "docs",  // 文档存放路径

  repo: "zxr627", //github图标链接
  print: true, //打印按钮
  // pure: true, //纯净模式！

  darkmode : "toggle", //在深色模式和浅色模式之间切换

  // fullscreen: true,

  // 页面元数据：贡献者，最后修改时间，编辑链接
  contributors: true,
  lastUpdated: false,
  editLink: false,

  breadcrumb: false, //路径导航
  breadcrumbIcon: false, //路径导航图标

  // navbar
  navbar,

  // sidebar
  sidebar,

  blog: {
    description: "世界和平",
    intro: "/intro.html",
    avatar,
    medias: {
      GitHub: "https://github.com/zxr627",
      Gitee: "https://gitee.com/zxr627/projects",
    },
  },

  locales: {
    "/": {
      footer: "<a href=\"https://beian.miit.gov.cn/\" rel=\"noopener noreferrer\">豫ICP备2026033694号</a> | Powered by <a href=\"https://v2.vuepress.vuejs.org/zh/\" rel=\"noopener noreferrer\">VuePress</a>",
      displayFooter: true,
      copyright: 'Copyright © 2025 - present',
      // copyright: `Copyright © 2025 - present
      //   <center>
      //   <script async src="//busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js"></script>
      //   <span id="busuanzi_container_site_pv">本站总访问量 <span id="busuanzi_value_site_pv"></span> 次</span>
      //   <span id="busuanzi_container_site_uv"> | 本站访客数 <span id="busuanzi_value_site_uv"></span> 人次</span>
      //   <span id="busuanzi_container_page_pv"> | 本文总阅读量 <span id="busuanzi_value_page_pv"></span> 次</span>
      //   </center>`,
      metaLocales: {
        editLink: "在 GitHub 上编辑此页",
      },
    },
  },

  navbarLayout: {
    start: ["Brand"],
    center: ["Links"],
    end: ["Language", "Repo", "Outlook"],
  },

  plugins: {
    seo: {
      ogp: (metadata, page, app) => {
        const home = page.path === "/";
        const title = home ? app.siteData.title : page.title;
        const description = home
          ? page.frontmatter.description || page.frontmatter.tagline
          : metadata["og:description"];

        return {
          ...metadata,
          "og:title": title,
          "og:description": String(description || title),
          "og:image": new URL(avatar, hostname).href,
        };
      },
    },
    blog: {
      excerptLength: 0,
    },
    components: {
      components: [
        "SiteInfo",
        "VPCard",
        "FontIcon",
        "Badge",
        "Share",
      ]
    },
    comment: {
      provider: "Giscus", // Artalk | Giscus | Waline | Twikoo
      repo: "zxr627/vuepress-blog",
      repoId: "R_kgDOPtIjfg",
      category: "Announcements",
      categoryId: "DIC_kwDOPtIjfs4CvOyd",
    },
    // install @waline/client before enabling it
    // WARNING: This is a test server for demo only.
    // You should create and use your own comment service in production.
    // comment: {
    //   provider: "Waline",
    //   serverURL: "https://waline-comment.vuejs.press",
    // },

    // all features are enabled for demo, only preserve features you need here
    mdEnhance: {
      align: true,
      attrs: true,
      tasklist: true,
      // install chart.js before enabling it
      // chart: true,

      codetabs: true,

      // insert component easily
      component: true,
     
      demo: true,

      // install echarts before enabling it
      // echarts: true,

      figure: true,

      // install flowchart.ts before enabling it
      // flowchart: true,

      // gfm requires mathjax-full to provide tex support
      // gfm: true,

      imgLazyload: true,
      imgSize: true,
      include: true,

      // install katex before enabling it
      // katex: true,

      // install mathjax-full before enabling it
      // mathjax: true,

      mark: true,

      // install mermaid before enabling it
      // mermaid: true,

      playground: {
        presets: ["ts", "vue"],
      },

      // install reveal.js before enabling it
      // revealJs: {
      //   plugins: ["highlight", "math", "search", "notes", "zoom"],
      // },

      stylize: [
        {
          matcher: "Recommended",
          replacer: ({ tag }) => {
            if (tag === "em")
              return {
                tag: "Badge",
                attrs: { type: "tip" },
                content: "Recommended",
              };
          },
        },
      ],
      sub: true,
      sup: true,
      tabs: true,
      vPre: true,

      // install @vue/repl before enabling it
      // vuePlayground: true,
    },

  },

}, { custom: true });
