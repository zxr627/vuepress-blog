import { defineClientConfig } from "vuepress/client";
import ArticleLayout from "./components/ArticleLayout.vue";
import { setupTransparentNavbar } from "vuepress-theme-hope/presets/transparentNavbar.js";
import "vuepress-theme-hope/presets/round-blogger-avatar.scss";
import "vuepress-theme-hope/presets/shinning-feature-panel.scss";
import "vuepress-theme-hope/presets/bounce-icon.scss";
import "lxgw-wenkai-screen-webfont/style.css";
import { isIOSTouchDevice } from "./touchCompatBrowser.mjs";
import { createTouchCompatController } from "./touchCompatController.mjs";

const DEBUG_QUERY_KEY = "debug";
const DEBUG_STORAGE_KEY = "zxr-mobile-debug";
const OPEN_QUERY_KEY = "debugOpen";
const PANEL_QUERY_KEY = "debugPanel";
const PANEL_STORAGE_KEY = "zxr-mobile-debug-panel";
const REPORT_QUERY_KEY = "reportUrl";
const REPORT_STORAGE_KEY = "zxr-debug-report-url";
const TOUCH_PROBE_QUERY_KEY = "touchProbe";
const DEBUG_REPLAY_LIMIT = 30;
const RUNNING_TIME_START = new Date("2025-07-15").getTime();
const ICP_FILING_URL = "https://beian.miit.gov.cn/";

type DebugLogType =
  | "info"
  | "error"
  | "unhandledrejection"
  | "route"
  | "interaction";

type DebugLog = {
  type: DebugLogType;
  message: string;
};

type DebugReport = {
  className?: string;
  href: string;
  message: string;
  reportUrl?: string | null;
  tagName?: string;
  targetHref?: string | null;
  targetText?: string;
  timestamp: string;
  type: DebugLogType;
  userAgent: string;
};

type DebugPanel = "default" | "system" | "network" | "element" | "storage";

declare global {
  interface Window {
    __zxrDebugListenersBound?: boolean;
    __zxrTouchCompatBound?: boolean;
    __zxrTouchProbeMounted?: boolean;
    __zxrVConsoleLoaded?: boolean;
    __zxrRunningTimeFooterBound?: boolean;
    __zxrIcpFilingLinkBound?: boolean;
    __zxrVConsoleInstance?: {
      destroy?: () => void;
      hide?: () => void;
      show?: () => void;
      showSwitch?: () => void;
      showPlugin?: (name: DebugPanel) => void;
    };
  }
}

const env = (import.meta as ImportMeta & {
  env?: Record<string, string | undefined>;
}).env;

const normalizeHttpUrl = (value: string | null | undefined): string | null => {
  if (!value || value === "0") return null;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
};

const resolveDebugFlag = (): boolean => {
  const url = new URL(window.location.href);
  const flag = url.searchParams.get(DEBUG_QUERY_KEY);

  if (flag === "1") {
    window.localStorage.setItem(DEBUG_STORAGE_KEY, "1");
    return true;
  }

  if (flag === "0") {
    window.localStorage.removeItem(DEBUG_STORAGE_KEY);
    return false;
  }

  return window.localStorage.getItem(DEBUG_STORAGE_KEY) === "1";
};

const resolveReportUrl = (): string | null => {
  const url = new URL(window.location.href);
  const queryValue = url.searchParams.get(REPORT_QUERY_KEY);

  if (queryValue !== null) {
    const normalized = normalizeHttpUrl(queryValue);

    if (normalized) {
      window.localStorage.setItem(REPORT_STORAGE_KEY, normalized);
      return normalized;
    }

    window.localStorage.removeItem(REPORT_STORAGE_KEY);
    return null;
  }

  return (
    normalizeHttpUrl(window.localStorage.getItem(REPORT_STORAGE_KEY)) ||
    normalizeHttpUrl(env?.VITE_DEBUG_REPORT_URL)
  );
};

const resolveDebugPanel = (): DebugPanel => {
  const url = new URL(window.location.href);
  const panel = (url.searchParams.get(PANEL_QUERY_KEY) || "").toLowerCase();

  const panelMap: Record<string, DebugPanel> = {
    log: "default",
    default: "default",
    system: "system",
    network: "network",
    element: "element",
    elements: "element",
    storage: "storage",
  };

  const queryPanel = panelMap[panel];

  if (queryPanel) {
    window.localStorage.setItem(PANEL_STORAGE_KEY, queryPanel);
    return queryPanel;
  }

  const storedPanel = window.localStorage.getItem(PANEL_STORAGE_KEY);
  return panelMap[storedPanel || ""] || "default";
};

const resolveDebugOpen = (): boolean => {
  const url = new URL(window.location.href);
  return url.searchParams.get(OPEN_QUERY_KEY) === "1";
};

const resolveTouchProbeFlag = (): boolean => {
  const url = new URL(window.location.href);
  return url.searchParams.get(TOUCH_PROBE_QUERY_KEY) === "1";
};

const formatRunningTime = (): string => {
  const elapsed = Math.max(0, Date.now() - RUNNING_TIME_START);
  const days = Math.floor(elapsed / 86_400_000);
  const hours = Math.floor((elapsed % 86_400_000) / 3_600_000);
  const minutes = Math.floor((elapsed % 3_600_000) / 60_000);
  const seconds = Math.floor((elapsed % 60_000) / 1_000);

  return `本站已运行 ${days} 天 ${hours} 小时 ${minutes} 分钟 ${seconds} 秒`;
};

const mountRunningTimeFooter = (): void => {
  if (window.__zxrRunningTimeFooterBound) return;
  window.__zxrRunningTimeFooterBound = true;

  const render = (): boolean => {
    const footer = document.querySelector<HTMLElement>(".vp-footer");
    if (!footer) return false;

    let runningTime = footer.querySelector<HTMLElement>("#zxr-running-time");

    if (!runningTime) {
      runningTime = document.createElement("div");
      runningTime.id = "zxr-running-time";
      runningTime.setAttribute("aria-live", "off");
      footer.append(runningTime);
    }

    // Only update the timer node; replacing footer.innerHTML disconnects its links.
    runningTime.textContent = formatRunningTime();
    return true;
  };

  const start = (): void => {
    if (!render()) {
      window.setTimeout(start, 50);
      return;
    }

    window.setInterval(render, 1_000);
  };

  window.setTimeout(start, 0);
};

const bindIcpFilingLink = (): void => {
  if (window.__zxrIcpFilingLinkBound) return;
  window.__zxrIcpFilingLinkBound = true;

  document.addEventListener(
    "click",
    (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const link = event.target.closest<HTMLAnchorElement>(
        `a[href="${ICP_FILING_URL}"]`,
      );

      if (!link) return;

      event.preventDefault();
      window.location.assign(link.href);
    },
    true,
  );
};

const describeTargetElement = (element: Element | null): string => {
  if (!element) return "target: none";

  const text = (element.textContent || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 28);
  const className = String(element.className || "")
    .trim()
    .replace(/\s+/g, ".");

  return [
    element.tagName.toLowerCase(),
    className ? `.${className}` : "",
    text ? ` ${text}` : "",
  ].join("");
};

const emitTouchCompatMessage = (message: string): void => {
  window.dispatchEvent(
    new CustomEvent("zxr-touch-compat", {
      detail: message,
    }),
  );
};

const getCompatNavigationHref = (element: HTMLElement): string | null => {
  if (!(element instanceof HTMLAnchorElement)) return null;
  if (!element.href) return null;
  if (element.target && element.target.toLowerCase() === "_blank") return null;
  if (element.hasAttribute("download")) return null;

  try {
    const url = new URL(element.href, window.location.href);

    if (url.hash && url.pathname === window.location.pathname && url.search === window.location.search)
      return null;

    return url.toString();
  } catch {
    return null;
  }
};

const sendDebugReport = (reportUrl: string | null, payload: DebugReport): void => {
  if (!reportUrl) return;

  const body = JSON.stringify(payload);

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(reportUrl, blob)) return;
    }
  } catch {
    // Ignore and fallback to fetch below.
  }

  void fetch(reportUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
    mode: "cors",
  }).catch(() => {
    // Ignore reporting failures in the client.
  });
};

const createDebugBuffer = (reportUrl: string | null): DebugLog[] => {
  const logs: DebugLog[] = [];

  const push = (
    type: DebugLogType,
    message: string,
    extra: Partial<DebugReport> = {},
  ): void => {
    if (logs.length >= DEBUG_REPLAY_LIMIT) logs.shift();

    logs.push({ type, message });

    sendDebugReport(reportUrl, {
      type,
      message,
      href: window.location.href,
      userAgent: window.navigator.userAgent,
      timestamp: new Date().toISOString(),
      reportUrl,
      ...extra,
    });
  };

  if (window.__zxrDebugListenersBound) return logs;
  window.__zxrDebugListenersBound = true;

  window.addEventListener("error", (event) => {
    const location =
      event.filename && event.lineno
        ? ` (${event.filename}:${event.lineno}:${event.colno ?? 0})`
        : "";

    push("error", event.error?.stack || `${event.message}${location}`);
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason =
      event.reason instanceof Error
        ? event.reason.stack || event.reason.message
        : String(event.reason);

    push("unhandledrejection", reason);
  });

  window.addEventListener("hashchange", () => {
    push("route", `hashchange -> ${window.location.href}`);
  });

  window.addEventListener("popstate", () => {
    push("route", `popstate -> ${window.location.href}`);
  });

  document.addEventListener(
    "click",
    (event) => {
      const target =
        event.target instanceof Element
          ? event.target.closest("a, button, [role='button']")
          : null;

      if (!target) return;

      const text = (target.textContent || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 120);
      const href =
        target instanceof HTMLAnchorElement
          ? target.href
          : target.getAttribute("href");

      push(
        "interaction",
        `[click] ${(target.tagName || "").toLowerCase()} ${text || "(empty)"}`,
        {
          className: target.className || undefined,
          tagName: target.tagName,
          targetHref: href,
          targetText: text,
        },
      );
    },
    true,
  );

  return logs;
};

const replayBufferedLogs = (logs: DebugLog[]): void => {
  for (const entry of logs) {
    if (entry.type === "error") {
      console.error("[captured error]", entry.message);
      continue;
    }

    if (entry.type === "unhandledrejection") {
      console.warn("[captured unhandledrejection]", entry.message);
      continue;
    }

    console.info(`[captured ${entry.type}]`, entry.message);
  }
};

const mountTouchProbe = (): void => {
  if (window.__zxrTouchProbeMounted) return;
  window.__zxrTouchProbeMounted = true;

  const panel = document.createElement("div");
  panel.id = "zxr-touch-probe";
  panel.setAttribute(
    "style",
    [
      "position:fixed",
      "right:8px",
      "bottom:8px",
      "z-index:2147483645",
      "max-width:240px",
      "padding:8px 10px",
      "border-radius:10px",
      "background:rgba(17,24,39,0.86)",
      "color:#fff",
      "font:12px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
      "white-space:pre-line",
      "pointer-events:none",
      "box-shadow:0 8px 24px rgba(0,0,0,0.25)",
    ].join(";"),
  );

  const counts: Record<string, number> = {
    pointerdown: 0,
    pointerup: 0,
    touchstart: 0,
    touchend: 0,
    click: 0,
  };

  const getBundleName = (): string => {
    const appScript = Array.from(document.scripts).find((script) =>
      /\/assets\/app-[^/]+\.js/.test(script.src),
    );

    return appScript?.src.split("/").pop() || "unknown";
  };

  const render = (lastLine = "waiting for touch..."): void => {
    panel.textContent = [
      "Touch Probe",
      `bundle: ${getBundleName()}`,
      `path: ${window.location.pathname}`,
      `pointerdown: ${counts.pointerdown}  click: ${counts.click}`,
      `touchstart: ${counts.touchstart}  touchend: ${counts.touchend}`,
      lastLine,
    ].join("\n");
  };

  const probe = (
    eventName: keyof typeof counts,
    target: EventTarget | null,
    point?: { x: number; y: number },
  ): void => {
    counts[eventName] += 1;

    const targetElement = target instanceof Element ? target : null;
    const topElement =
      point && document.elementFromPoint(point.x, point.y)
        ? document.elementFromPoint(point.x, point.y)
        : null;

    const line = point
      ? `${eventName}: ${describeTargetElement(targetElement)} | top ${describeTargetElement(topElement)} @ ${Math.round(point.x)},${Math.round(point.y)}`
      : `${eventName}: ${describeTargetElement(targetElement)}`;

    render(line);
  };

  document.body.appendChild(panel);
  render();

  const pointerHandler = (event: PointerEvent): void => {
    probe(event.type as keyof typeof counts, event.target, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  const touchHandler = (event: TouchEvent): void => {
    const touch = event.changedTouches?.[0] || event.touches?.[0];
    probe(event.type as keyof typeof counts, event.target, touch
      ? { x: touch.clientX, y: touch.clientY }
      : undefined);
  };

  const clickHandler = (event: MouseEvent): void => {
    probe("click", event.target, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  document.addEventListener("pointerdown", pointerHandler, true);
  document.addEventListener("pointerup", pointerHandler, true);
  document.addEventListener("touchstart", touchHandler, true);
  document.addEventListener("touchend", touchHandler, true);
  document.addEventListener("click", clickHandler, true);

  window.addEventListener("hashchange", () => render("route: hashchange"));
  window.addEventListener("popstate", () => render("route: popstate"));
  window.addEventListener("zxr-touch-compat", (event) => {
    if (event instanceof CustomEvent && typeof event.detail === "string")
      render(event.detail);
  });
};

const bindIOSTouchCompat = (): void => {
  if (
    window.__zxrTouchCompatBound ||
    !isIOSTouchDevice({
      userAgent: window.navigator.userAgent,
      platform: window.navigator.platform,
      maxTouchPoints: window.navigator.maxTouchPoints,
    })
  ) {
    return;
  }

  window.__zxrTouchCompatBound = true;

  const interactiveSelector = [
    "a[href]",
    "button",
    "[role='button']",
    "[role='navigation']",
    ".vp-dropdown-title",
    ".vp-nav-screen-menu-title",
    ".vp-toggle-navbar-button",
    ".vp-toggle-sidebar-button",
    ".page-category-item.clickable",
    ".page-tag-item.clickable",
    ".vp-blogger[role='link']",
  ].join(", ");

  let compatDispatching = false;

  const findInteractiveTarget = (target: EventTarget | null): HTMLElement | null => {
    if (!(target instanceof Element)) return null;

    const interactive = target.closest(interactiveSelector);

    if (!(interactive instanceof HTMLElement)) return null;
    if (interactive.closest("#__vconsole, #zxr-touch-probe")) return null;
    if (interactive.matches(":disabled")) return null;
    if (interactive.getAttribute("aria-disabled") === "true") return null;

    return interactive;
  };

  const controller = createTouchCompatController({
    schedule: (callback, delay) => window.setTimeout(callback, delay),
    activate: (interactive: HTMLElement, point: { x: number; y: number }) => {
      const hardNavigateHref = getCompatNavigationHref(interactive);

      if (hardNavigateHref) {
        emitTouchCompatMessage(
          `compat-nav: ${describeTargetElement(interactive)} -> ${hardNavigateHref.replace(window.location.origin, "")}`,
        );
        window.location.assign(hardNavigateHref);
        return;
      }

      compatDispatching = true;
      emitTouchCompatMessage(
        `compat-click: ${describeTargetElement(interactive)} @ ${Math.round(point.x)},${Math.round(point.y)}`,
      );

      interactive.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          composed: true,
          view: window,
          clientX: point.x,
          clientY: point.y,
        }),
      );

      window.setTimeout(() => {
        compatDispatching = false;
      }, 0);
    },
  });

  document.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.changedTouches?.[0] || event.touches?.[0];
      if (!touch) return;

      controller.touchStart(findInteractiveTarget(event.target), {
        x: touch.clientX,
        y: touch.clientY,
      });
    },
    true,
  );

  document.addEventListener(
    "touchmove",
    (event) => {
      const touch = event.changedTouches?.[0] || event.touches?.[0];
      if (!touch) return;

      controller.touchMove({
        x: touch.clientX,
        y: touch.clientY,
      });
    },
    true,
  );

  document.addEventListener(
    "click",
    (event) => {
      if (compatDispatching) return;

      controller.click(findInteractiveTarget(event.target));
    },
    true,
  );

  document.addEventListener(
    "touchcancel",
    () => {
      controller.touchCancel();
    },
    true,
  );

  document.addEventListener(
    "touchend",
    (event) => {
      const touch = event.changedTouches?.[0] || event.touches?.[0];
      if (!touch) return;

      controller.touchEnd(
        findInteractiveTarget(event.target),
        {
        x: touch.clientX,
        y: touch.clientY,
        },
        () => event.defaultPrevented,
      );
    },
    true,
  );
};

const syncDebugConsoleVisibility = (
  instance: NonNullable<Window["__zxrVConsoleInstance"]>,
  openPanel: boolean,
  panel: DebugPanel,
): void => {
  instance.showSwitch?.();

  if (openPanel) {
    instance.show?.();
    instance.showPlugin?.(panel);
    return;
  }

  // Some iOS webviews restore the previous open state of vConsole.
  // Force-hide it so only the floating switch remains visible.
  const hidePanel = (): void => {
    instance.hide?.();
  };

  hidePanel();
  window.setTimeout(hidePanel, 0);
  window.setTimeout(hidePanel, 120);
};

const enableMobileDebug = async (
  logs: DebugLog[],
  reportUrl: string | null,
  panel: DebugPanel,
  openPanel: boolean,
): Promise<void> => {
  if (window.__zxrVConsoleLoaded) {
    if (window.__zxrVConsoleInstance) {
      syncDebugConsoleVisibility(
        window.__zxrVConsoleInstance,
        openPanel,
        panel,
      );
    }
    replayBufferedLogs(logs);
    return;
  }

  try {
    const { default: VConsole } = await import("vconsole");
    const instance = new VConsole({
      defaultPlugins: ["system", "network", "element", "storage"],
      theme: "light",
    });

    window.__zxrVConsoleLoaded = true;
    window.__zxrVConsoleInstance = instance;
    syncDebugConsoleVisibility(instance, openPanel, panel);

    console.info("[debug] 手机调试已开启，地址加 ?debug=0 可关闭。");
    console.info("[debug] 默认只显示悬浮按钮；如需直接展开面板，可加 ?debugOpen=1。");
    console.info("[debug] 当前页面：", window.location.href);
    console.info("[debug] User-Agent：", window.navigator.userAgent);

    if (reportUrl) {
      console.info("[debug] 远程上报已开启：", reportUrl);
    } else {
      console.info(
        "[debug] 当前未配置远程上报，如需启用可在地址后加 ?reportUrl=https://你的接收地址",
      );
    }

    console.info("[debug] 当前调试面板：", panel);

    replayBufferedLogs(logs);
  } catch (error) {
    console.error("加载 vConsole 调试面板失败", error);
  }
};

export default defineClientConfig({
  layouts: { Layout: ArticleLayout },
  enhance: ({ router }) => {
    if (typeof window === "undefined") return;

    router.beforeEach((to, from) => {
      if (from.path !== "/intro.html" || to.path === from.path) return true;

      // The theme keeps PortfolioHero alive during the leave transition and
      // can read an invalid media item after its page data has changed.
      window.location.assign(to.fullPath);
      return false;
    });
  },
  setup: () => {
    setupTransparentNavbar({ type: "homepage" });

    if (typeof window === "undefined") return;

    mountRunningTimeFooter();
    bindIcpFilingLink();

    bindIOSTouchCompat();

    if (resolveTouchProbeFlag()) mountTouchProbe();

    if (!resolveDebugFlag()) {
      if (window.__zxrVConsoleLoaded) {
        window.__zxrVConsoleInstance?.destroy?.();
        window.__zxrVConsoleInstance = undefined;
        window.__zxrVConsoleLoaded = false;
      }

      return;
    }

    const reportUrl = resolveReportUrl();
    const panel = resolveDebugPanel();
    const openPanel = resolveDebugOpen();
    const logs = createDebugBuffer(reportUrl);
    void enableMobileDebug(logs, reportUrl, panel, openPanel);
  },
});
