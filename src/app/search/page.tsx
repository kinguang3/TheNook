import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { getCatalog, getRatingStats } from "@/lib/data";
import { SearchClient } from "@/components/search-client";

type SearchPageProps = {
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    title: `搜索${q ? ` / ${q}` : ""} | Casebook Timeline`,
    description: "按作者、书籍与时间线三个维度检索推理小说档案。",
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;

  // 搜索需登录：先确认会话，未登录直接跳转，避免为匿名访客读取目录/评分
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const [{ books, authors }, ratingStats] = await Promise.all([
    getCatalog(),
    getRatingStats(),
  ]);
  const ratingAverages = Object.fromEntries(
    ratingStats.map((stat) => [stat.bookId, stat.avgValue]),
  );

  return (
    <main>
      <SearchClient
        books={books}
        authors={authors}
        initialQuery={q ?? ""}
        ratingAverages={ratingAverages}
      />
    </main>
  );
}
