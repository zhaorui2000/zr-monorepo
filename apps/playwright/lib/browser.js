'use strict';

// ---------------------------------------------------------------------------
// 浏览器管理
// 使用持久化用户目录保存设备标识；登录 token 由 auth.js 单独持久化
// ---------------------------------------------------------------------------

const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PROFILE_DIR = path.join(ROOT, '.profile');

// 使用正常桌面 Chrome 的 UA，避免站点对 Headless 做额外限制
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function launchLocalBrowser({ headless = true } = {}) {
  ensureDir(PROFILE_DIR);
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless,
    viewport: { width: 1280, height: 900 },
    locale: 'zh-CN',
    userAgent: USER_AGENT,
  });
  return context;
}

// 通过 users/current 接口判断是否已登录
async function getCurrentUser(context) {
  const url =
    'https://login.fenbi.com/api/users/current' +
    '?kav=125&av=127&hav=125&app=web&gav=2';
  try {
    const res = await context.request.get(url, { timeout: 15000 });
    if (res.status() !== 200) return null;
    const data = await res.json().catch(() => null);
    if (!data) return null;
    // 登录后返回结构里通常带有用户信息
    const user = data.data || data.user || data;
    const signed = Boolean(
      user && (user.userId || user.id || user.uid || user.phone || user.nickname || user.user_id)
    );
    return signed ? user : null;
  } catch (e) {
    return null;
  }
}

async function waitForLogin(context, { timeoutMs = 10 * 60 * 1000, intervalMs = 2000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const user = await getCurrentUser(context);
    if (user) return user;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error('等待登录超时，请重新运行 login');
}

module.exports = {
  ROOT,
  ensureDir,
  launchLocalBrowser,
  getCurrentUser,
  waitForLogin,
};
