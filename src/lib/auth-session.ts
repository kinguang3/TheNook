// proxy 验签后写入请求头的用户信息，供 RSC 复用；不可直接用客户端传来的同名头。
export const SESSION_USER_ID_HEADER = "x-nook-uid";
export const SESSION_USER_EMAIL_HEADER = "x-nook-uem";

// @supabase/ssr 默认用 sb-<project-ref>-auth-token 存会话；
// 没有该前缀的 Cookie 时无需初始化 Supabase 客户端。
export const SESSION_COOKIE_PREFIX = "sb-";

// 会话 Cookie 可能是整块，也可能被拆成 -auth-token.0 / .1；
// PKCE verifier 等同前缀 Cookie 不算会话，避免为它们白跑验签。
const SESSION_COOKIE_PATTERN = /-auth-token(?:\.\d+)?$/;

export function isSessionCookie(name: string): boolean {
  return (
    name.startsWith(SESSION_COOKIE_PREFIX) &&
    SESSION_COOKIE_PATTERN.test(name)
  );
}

export type SessionUser = {
  id: string;
  email: string | null;
};
