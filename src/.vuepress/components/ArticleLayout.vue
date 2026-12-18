<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { usePageFrontmatter } from "vuepress/client";
import Layout from "vuepress-theme-hope/layouts/Layout.js";
import { isIOSTouchDevice } from "../touchCompatBrowser.mjs";

declare const __WECHAT_SHARE__: { name: string; action: "qrcode"; shape: string };

const frontmatter = usePageFrontmatter();
const qrService = __WECHAT_SHARE__;
const article = computed(() => {
  // Share only the published article URL, never browser query parameters or hashes.
  const head = frontmatter.value.head ?? [];
  const meta = (key: string) =>
    head.find(([tag, attrs]) => tag === "meta" && attrs.property === key)?.[1].content;
  const url = meta("og:url");
  return meta("og:type") === "article" && url ? { title: meta("og:title"), url } : null;
});

const mobileShare = ref(false);
const sharing = ref(false);
const failedUrl = ref("");

onMounted(() => {
  mobileShare.value = typeof navigator.share === "function" && (
    isIOSTouchDevice(navigator) ||
    /Android|Mobile|HarmonyOS/i.test(navigator.userAgent) ||
    window.matchMedia("(pointer: coarse) and (hover: none)").matches
  );
});

const canShare = computed(() => {
  const data = article.value;
  return mobileShare.value && data && failedUrl.value !== data.url &&
    (navigator.canShare?.(data) ?? true);
});

async function shareArticle() {
  const data = article.value;
  if (!data || sharing.value) return;

  sharing.value = true;
  try {
    await navigator.share(data);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return;
    failedUrl.value = data.url;
  } finally {
    sharing.value = false;
  }
}
</script>

<template>
  <Layout>
    <template #contentAfter>
      <div v-if="article" class="wechat-share">
        <button
          v-if="canShare"
          class="vp-share-button"
          type="button"
          :disabled="sharing"
          @click="shareArticle"
        >
          <FontIcon icon="paper-plane" aria-hidden="true" />
          分享文章
        </button>
        <template v-else>
          <span v-if="failedUrl === article.url" role="status">系统分享不可用</span>
          <Share :services="[{ ...qrService, link: article.url }]" />
        </template>
      </div>
    </template>
  </Layout>
</template>

<style lang="scss">
.wechat-share {
  margin-top: 1.25rem;
  text-align: center;

  .vp-share-button {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 44px;
    color: var(--theme-color);
    font: inherit;
    font-size: 0.95rem;

    &[data-balloon-pos]::before {
      display: none;
    }

    &[data-balloon-pos]::after {
      all: unset;
      content: attr(aria-label);
    }

    .vp-share-icon.plain {
      color: inherit;
      width: 1.3rem;
      height: 1.3rem;
    }
  }

  @media print {
    display: none;
  }
}
</style>
