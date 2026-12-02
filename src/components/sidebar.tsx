"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";

type SidebarProps = {
  userEmail: string | null;
};

const MIN_WIDTH = 160;
const MAX_WIDTH = 440;
const DEFAULT_WIDTH = 240;

const NAV_ITEMS: {
  id: "timeline" | "search" | "shelf" | "signup";
  label: string;
  href: string;
  requiresGuest?: boolean;
}[] = [
  { id: "timeline", label: "时间线", href: "/#timeline" },
  { id: "search", label: "搜索", href: "/search" },
  { id: "shelf", label: "书架", href: "/shelf" },
  { id: "signup", label: "注册", href: "/signup", requiresGuest: true },
];

export function Sidebar({ userEmail }: SidebarProps) {
  const pathname = usePathname();
  // 首屏统一用默认宽度，避免 SSR 与客户端读 localStorage 后首帧不一致；
  // 视觉宽度由 layout 里的内联脚本提前恢复，挂载后再同步状态与 aria 值。
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const skipInitialWidthEffect = useRef(true);
  const skipInitialPersist = useRef(true);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem("sidebar-width"));
      if (Number.isFinite(saved) && saved >= MIN_WIDTH && saved <= MAX_WIDTH) {
        setWidth(saved);
      }
    } catch {
      // 隐私模式等禁用存储时保持默认宽度
    }
  }, []);

  useEffect(() => {
    // 首个 effect 已由内联脚本恢复视觉宽度，这里跳过默认值写入
    if (skipInitialWidthEffect.current) {
      skipInitialWidthEffect.current = false;
      return;
    }
    document.documentElement.style.setProperty("--sidebar-w", `${width}px`);
  }, [width]);

  // 拖拽时 width 每帧都在变：延迟写入 localStorage，避免同步 I/O 阻塞拖动。
  // 首次挂载不写默认值，避免每次打开页面都做一次无意义的存储写入。
  useEffect(() => {
    if (skipInitialPersist.current) {
      skipInitialPersist.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem("sidebar-width", String(width));
      } catch {
        // 隐私模式等禁用存储时忽略，宽度仍对当前页面生效
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [width]);

  // 拖拽中途卸载时也要移除 document 监听与拖拽状态类
  useEffect(() => () => dragCleanupRef.current?.(), []);

  const resizeBy = useCallback((delta: number) => {
    setWidth((current) =>
      Math.min(Math.max(current + delta, MIN_WIDTH), MAX_WIDTH),
    );
  }, []);

  const handleResizeKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        resizeBy(-16);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        resizeBy(16);
      } else if (event.key === "Home") {
        event.preventDefault();
        setWidth(MIN_WIDTH);
      } else if (event.key === "End") {
        event.preventDefault();
        setWidth(MAX_WIDTH);
      }
    },
    [resizeBy],
  );

  const handleResizeStart = useCallback((event: React.PointerEvent) => {
    event.preventDefault();
    dragCleanupRef.current?.();
    const startX = event.clientX;
    const startWidth = width;
    const resizer = event.currentTarget;
    let latest = startWidth;
    let dirty = false;
    let frame = 0;

    // 拖动期间直接写 CSS 变量，只在松手时同步 React 状态：
    // 避免每个 pointermove 都重渲染侧边栏与导航；再用 rAF 合并同一帧内的多次移动
    const applyWidth = () => {
      frame = 0;
      document.documentElement.style.setProperty(
        "--sidebar-w",
        `${latest}px`,
      );
      resizer.setAttribute("aria-valuenow", String(latest));
    };

    const handleMove = (moveEvent: PointerEvent) => {
      latest = Math.min(
        Math.max(startWidth + (moveEvent.clientX - startX), MIN_WIDTH),
        MAX_WIDTH,
      );
      if (latest === startWidth && !dirty) return;
      dirty = true;
      if (frame) return;
      frame = window.requestAnimationFrame(applyWidth);
    };

    function cleanup() {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
      document.removeEventListener("pointercancel", handleUp);
      document.body.classList.remove("sidebar-resizing");
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      dragCleanupRef.current = null;
    }

    function handleUp() {
      cleanup();
      if (dirty) setWidth(latest);
    }

    dragCleanupRef.current = cleanup;
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    document.addEventListener("pointercancel", handleUp);
    document.body.classList.add("sidebar-resizing");
  }, [width]);

  const isActive = (id: string) => {
    if (id === "timeline") return pathname === "/";
    if (id === "search") return pathname.startsWith("/search");
    if (id === "shelf") return pathname.startsWith("/shelf");
    if (id === "signup") return pathname.startsWith("/signup");
    return false;
  };

  const isLoggedIn = Boolean(userEmail);

  return (
    <aside className="sidebar" id="site-sidebar">
      <div
        className="sidebar-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label="拖拽调节侧边栏宽度"
        aria-controls="site-sidebar"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        tabIndex={0}
        onPointerDown={handleResizeStart}
        onKeyDown={handleResizeKeyDown}
        onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
      />

      <div className="sidebar-brand">
        <p className="brand-kicker">推理小说档案</p>
        <Link className="wordmark" href="/" aria-label="Casebook Timeline 首页">
          <span>Casebook</span>
          <span>Timeline</span>
        </Link>
      </div>

      <nav className="sidebar-nav" aria-label="主导航">
        {NAV_ITEMS.filter(
          (item) => !item.requiresGuest || !isLoggedIn,
        ).map((item) => {
          const active = isActive(item.id);
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`sidebar-link${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        {userEmail ? (
          <>
            <p className="sidebar-user">{userEmail}</p>
            <SignOutButton />
          </>
        ) : (
          <p className="sidebar-status">未登录</p>
        )}
      </div>
    </aside>
  );
}