# 土豆：豆城守卫战

改编自 Rullfe《土豆的一生》（连载中）。网页版：注册→绑定 2FA（Authenticator 扫码）→纯数字 UID 登录→剧情+战斗 41 节点。

## 本机运行
```bash
python3 -m http.server 8899 --directory dist   # 打开 http://localhost:8899 
```
offline 模式：不连 Cloudflare 也能玩，账号存本机。

## 上线 Cloudflare
npx wrangler pages project create potato-game
npx wrangler kv namespace create POTATO_KV   # 把 id 填进 wrangler.toml
npx wrangler pages deploy dist --project-name potato-game
API: /api/register /api/login /api/verify-2fa /api/me /api/save /api/load /api/leaderboard

## 安卓
Android Studio 打开本目录（Kotlin, 包名 70C1.potato.game），Build APK。
