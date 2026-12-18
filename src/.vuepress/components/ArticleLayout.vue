<script setup lang="ts">
import { computed } from "vue";
import { usePageFrontmatter } from "vuepress/client";
import Layout from "vuepress-theme-hope/layouts/Layout.js";

declare const __WECHAT_SHARE__: { name: string; action: "qrcode"; shape: string };

const frontmatter = usePageFrontmatter();
const services = computed(() => {
  // Share only the published article URL, never browser query parameters or hashes.
  const head = frontmatter.value.head ?? [];
  const meta = (key: string) =>
    head.find(([tag, attrs]) => tag === "meta" && attrs.property === key)?.[1].content;
  const link = meta("og:url");
  return meta("og:type") === "article" && link ? [{ ...__WECHAT_SHARE__, link }] : [];
});
</script>

<template>
  <Layout>
    <template #contentAfter>
      <Share v-if="services.length" class="wechat-share" :services="services" />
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
