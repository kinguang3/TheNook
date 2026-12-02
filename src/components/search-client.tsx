"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Author, Book } from "@/lib/types";

type SearchClientProps = {
  books: Book[];
  authors: Author[];
  initialQuery: string;
  ratingAverages: Record<string, number>;
};

const DEBOUNCE_MS = 250;

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function SearchClient({
  books,
  authors,
  initialQuery,
  ratingAverages,
}: SearchClientProps) {
  const [query, setQuery] = useState(initialQuery);

  // 刷新 / 直接访问 / 浏览器前进后退时保留关键词
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // 轻量 debounce 后直接改写 URL：搜索是纯客户端过滤，
  // 用 router.replace 会让每次停顿都触发一次 RSC 往返、重渲染整页
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const current = new URLSearchParams(window.location.search).get("q") ?? "";
      if (current === query) return;
      window.history.replaceState(
        null,
        "",
        query ? `/search?q=${encodeURIComponent(query)}` : "/search",
      );
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  const keyword = normalize(query);
  const hasKeyword = keyword.length > 0;

  // 目录只变一次：预先拼好小写检索串，避免每次输入都对每个字段重复 toLowerCase；
  // 作者书目数顺手在同一次遍历里预聚合
  const searchIndex = useMemo(() => {
    const bookCountByAuthor = new Map<string, number>();
    const bookEntries = books.map((book) => {
      bookCountByAuthor.set(
        book.authorId,
        (bookCountByAuthor.get(book.authorId) ?? 0) + 1,
      );
      return {
        book,
        text: [
          book.title,
          book.blurb,
          book.authorName,
          book.seriesName,
          ...book.tags,
        ]
          .join("\n")
          .toLowerCase(),
        timelineText: [
          book.title,
          String(book.year),
          book.readTime,
          ...book.tags,
        ]
          .join("\n")
          .toLowerCase(),
      };
    });
    const authorEntries = authors.map((author) => ({
      author,
      text: `${author.name}\n${author.summary}`.toLowerCase(),
    }));
    return { bookEntries, authorEntries, bookCountByAuthor };
  }, [authors, books]);

  const results = useMemo(() => {
    if (!hasKeyword) return null;

    // 书籍与时间线维度共用一次遍历：分别命中 text / timelineText，
    // 同时收集作者 id，避免再为作者维度过一遍命中书籍
    const matchedBooks: Book[] = [];
    const timelineItems: Book[] = [];
    const matchedAuthorIds = new Set<string>();
    for (const entry of searchIndex.bookEntries) {
      if (entry.text.includes(keyword)) {
        matchedBooks.push(entry.book);
        matchedAuthorIds.add(entry.book.authorId);
      }
      if (entry.timelineText.includes(keyword)) {
        timelineItems.push(entry.book);
      }
    }

    const matchedAuthors = searchIndex.authorEntries
      .filter(
        (entry) =>
          entry.text.includes(keyword) ||
          matchedAuthorIds.has(entry.author.id),
      )
      .map((entry) => entry.author);

    return { matchedAuthors, matchedBooks, timelineItems };
  }, [hasKeyword, keyword, searchIndex]);

  const totalResults = results
    ? results.matchedAuthors.length +
      results.matchedBooks.length +
      results.timelineItems.length
    : 0;

  return (
    <>
      <section className="search-hero section-block">
        <h1>档案检索</h1>
        <input
          type="search"
          className="shelf-search search-input"
          placeholder="搜索作者、书名、标签、年份……"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="全局搜索"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          autoFocus
        />
        <p
          className="meta-text search-summary"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {!hasKeyword
            ? "输入关键词，同时检索作者 / 书籍 / 时间线三个维度。"
            : `共 ${totalResults} 条结果，关键词「${query.trim()}」`}
        </p>
      </section>

      {results && (
        <>
          <section className="section-block" aria-labelledby="search-authors">
            <div className="section-head">
              <div>
                <h2 id="search-authors">作者</h2>
              </div>
              <p className="meta-text">{results.matchedAuthors.length} 位</p>
            </div>
            {results.matchedAuthors.length === 0 ? (
              <p className="meta-text search-empty">没有匹配的作者。</p>
            ) : (
              <div className="search-list">
                {results.matchedAuthors.map((author) => {
                  const bookCount =
                    searchIndex.bookCountByAuthor.get(author.id) ?? 0;
                  return (
                    <Link
                      key={author.id}
                      className="search-row"
                      href={`/topic?type=author&id=${author.id}`}
                    >
                      <div className="search-row-text">
                        <div className="search-row-head">
                          <h3 className="search-row-title">{author.name}</h3>
                          <span className="meta-text">{bookCount} 本收录</span>
                        </div>
                        <p className="search-row-desc">{author.summary}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="section-block" aria-labelledby="search-books">
            <div className="section-head">
              <div>
                <h2 id="search-books">书籍</h2>
              </div>
              <p className="meta-text">{results.matchedBooks.length} 本</p>
            </div>
            {results.matchedBooks.length === 0 ? (
              <p className="meta-text search-empty">没有匹配的书籍。</p>
            ) : (
              <div className="search-list">
                {results.matchedBooks.map((book) => {
                  const rating = ratingAverages[book.id] ?? book.rating;
                  return (
                    <Link
                      key={book.id}
                      className="search-row has-cover"
                      href={`/books/${book.id}/reviews`}
                    >
                      <div className={`cover-block ${book.coverTone}`}>
                        {book.coverUrl ? (
                          <Image
                            className="cover-image"
                            src={book.coverUrl}
                            alt={`${book.title} 封面`}
                            fill
                            sizes="(max-width: 640px) 72px, 64px"
                          />
                        ) : (
                          <span className="cover-mark">{book.coverMark}</span>
                        )}
                      </div>
                      <div className="search-row-text">
                        <div className="search-row-head">
                          <h3 className="search-row-title">{book.title}</h3>
                          <span className="meta-text">
                            {book.year}　{book.readTime}　
                            {rating > 0
                              ? `${rating.toFixed(1)} / 5`
                              : "暂无评分"}
                          </span>
                        </div>
                        <p className="meta-text">
                          {book.authorName}，{book.seriesName}
                        </p>
                        <p className="search-row-desc">{book.blurb}</p>
                        <p className="card-tags">{book.tags.join("，")}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="section-block" aria-labelledby="search-timeline">
            <div className="section-head">
              <div>
                <h2 id="search-timeline">时间线</h2>
              </div>
              <p className="meta-text">{results.timelineItems.length} 个节点</p>
            </div>
            {results.timelineItems.length === 0 ? (
              <p className="meta-text search-empty">
                没有匹配的时间线节点。
              </p>
            ) : (
              <div className="search-list">
                {results.timelineItems.map((book) => (
                  <Link
                    key={book.id}
                    className="search-row"
                    href={`/?focus=${encodeURIComponent(book.id)}#timeline`}
                  >
                    <div className="search-row-text">
                      <div className="search-row-head">
                        <h3 className="search-row-title">{book.title}</h3>
                        <span className="meta-text">
                          {book.year}　{book.readTime}
                        </span>
                      </div>
                      <p className="meta-text">{book.authorName}</p>
                      <p className="card-tags">{book.tags.join("，")}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {totalResults === 0 && (
            <section className="section-block">
              <p className="meta-text search-empty">
                没有找到与「{query.trim()}」相关的内容。换个关键词试试，比如作者名、书名或标签。
              </p>
            </section>
          )}
        </>
      )}
    </>
  );
}
