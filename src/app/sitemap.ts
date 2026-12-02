import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { getCatalog } from "@/lib/data";
import { absoluteUrl } from "@/lib/site";

// 目录来自 Supabase：请求时生成，避免本地/CI 构建阶段依赖外部网络。
export const dynamic = "force-dynamic";

const HOME_ENTRY: MetadataRoute.Sitemap = [
  {
    url: absoluteUrl("/"),
    changeFrequency: "monthly",
    priority: 1,
  },
];

// 完整站点的映射结果也缓存：爬虫高频抓取时不必每次重新拼数组；
// 目录更新走 catalog 标签失效，最迟 10 分钟自然过期。
const buildSitemap = unstable_cache(
  async (): Promise<MetadataRoute.Sitemap> => {
    // 一次取回完整目录：route handler 里 React cache 不一定能去重，
    // 三个 getter 并行可能在冷缓存时重复请求同一份目录
    const { books, authors, seriesList } = await getCatalog();

    return [
      ...HOME_ENTRY,
      ...books.map((book) => ({
        url: absoluteUrl(`/books/${book.id}/reviews`),
        changeFrequency: "monthly" as const,
        priority: 0.8,
      })),
      ...authors.map((author) => ({
        url: absoluteUrl(
          `/topic?type=author&id=${encodeURIComponent(author.id)}`,
        ),
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
      ...seriesList.map((series) => ({
        url: absoluteUrl(
          `/topic?type=series&id=${encodeURIComponent(series.id)}`,
        ),
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
    ];
  },
  ["sitemap"],
  { revalidate: 600, tags: ["catalog"] },
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    return await buildSitemap();
  } catch {
    // 数据源暂不可用时不要整站 500，至少保留首页入口
    return HOME_ENTRY;
  }
}
