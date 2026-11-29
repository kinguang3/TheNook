import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import {
  SESSION_COOKIE_PREFIX,
  SESSION_USER_EMAIL_HEADER,
  SESSION_USER_ID_HEADER,
  type SessionUser,
} from "@/lib/auth-session";

// 同一请求里 layout / 页面 / action 会多次取客户端：用 React cache 复用，
// 避免重复读 Cookie 和初始化 auth 客户端。
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component; ignore middleware-safe writes.
          }
        },
      },
    },
  );
});

// 只需要判断登录态 / 取邮箱的调用方（layout、搜索页）走这里：
// proxy 已验签并写入用户头时无需初始化 Supabase 客户端；
// 头缺失（如 proxy 未覆盖的路径）才回退到 getUser。
export const getSessionUser = cache(
  async (): Promise<SessionUser | null> => {
    const headerStore = await headers();
    const id = headerStore.get(SESSION_USER_ID_HEADER);

    if (id) {
      return {
        id,
        email: headerStore.get(SESSION_USER_EMAIL_HEADER),
      };
    }

    // 没有 sb- 会话 Cookie 时 getUser 只会返回 AuthSessionMissingError；
    // 直接返回未登录，避免为匿名请求初始化 Supabase 客户端。
    const cookieStore = await cookies();
    if (
      !cookieStore
        .getAll()
        .some(({ name }) => name.startsWith(SESSION_COOKIE_PREFIX))
    ) {
      return null;
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    return user
      ? ({ id: user.id, email: user.email ?? null } satisfies SessionUser)
      : null;
  },
);

// 需要读写 Supabase 的调用方继续用这个：用户信息与客户端并行获取，
// 客户端本身也按请求缓存，不会和 getSessionUser 的兜底路径重复初始化。
export const getCurrentUser = cache(async () => {
  const [supabase, user] = await Promise.all([
    createClient(),
    getSessionUser(),
  ]);
  return { supabase, user };
});
