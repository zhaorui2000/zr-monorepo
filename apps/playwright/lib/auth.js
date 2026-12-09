'use strict';

// ---------------------------------------------------------------------------
// 登录态持久化
// 粉笔的会话 cookie 属于浏览器会话级，关闭后不会落盘，
// 所以在登录成功时主动导出 cookie + localStorage，之后导出时重新注入
// ---------------------------------------------------------------------------

const fs = require('fs');
const path = require('path');
const { ROOT, ensureDir } = require('./browser');

const AUTH_DIR = path.join(ROOT, 'auth');
const AUTH_FILE = path.join(AUTH_DIR, 'auth.json');

const ORIGINS = [
  'https://login.fenbi.com',
  'https://spa.fenbi.com',
  'https://www.fenbi.com',
];

async function collectStorage(context) {
  const storages = {};
  for (const origin of ORIGINS) {
    const page = await context.newPage();
    try {
      await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(500);
      storages[origin] = await page.evaluate(() => {
        const dump = (s) => {
          const out = {};
          for (let i = 0; i < s.length; i++) {
            const k = s.key(i);
            out[k] = s.getItem(k);
          }
          return out;
        };
        return { local: dump(localStorage), session: dump(sessionStorage) };
      });
    } catch (e) {
      storages[origin] = { error: String(e && e.message ? e.message : e) };
    } finally {
      await page.close().catch(() => {});
    }
  }
  return storages;
}

async function saveAuth(context) {
  ensureDir(AUTH_DIR);
  const cookies = await context.cookies();
  const storages = await collectStorage(context);
  const data = {
    savedAt: new Date().toISOString(),
    cookies,
    storages,
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
  return { file: AUTH_FILE, cookies, storages };
}

function loadAuth() {
  if (!fs.existsSync(AUTH_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
  } catch (e) {
    return null;
  }
}

// 将保存的 cookie 续期后重新注入上下文
async function restoreAuth(context, auth) {
  if (!auth) return false;
  const year = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
  const cookies = (auth.cookies || []).map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path || '/',
    expires: c.expires && c.expires > 0 ? c.expires : year,
    httpOnly: Boolean(c.httpOnly),
    secure: Boolean(c.secure),
    sameSite: c.sameSite || 'Lax',
  }));
  if (cookies.length) await context.addCookies(cookies);

  // localStorage 按源注入
  const storages = auth.storages || {};
  const initScript = `(() => {
    const data = ${JSON.stringify(storages)};
    const entry = data[window.location.origin];
    if (!entry || entry.error) return;
    try {
      for (const [k, v] of Object.entries(entry.local || {})) localStorage.setItem(k, v);
      for (const [k, v] of Object.entries(entry.session || {})) sessionStorage.setItem(k, v);
    } catch (e) {}
  })();`;
  await context.addInitScript({ content: initScript });
  return true;
}

module.exports = { AUTH_FILE, saveAuth, loadAuth, restoreAuth };
