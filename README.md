# 🥔 土豆：豆城守卫战 · Cloudflare Worker & Pages

## 目录结构（Cloudflare Pages Advanced Mode）
```
dist/                    ← 部署输出目录（整个目录原样上传到 Cloudflare Pages）
├── _worker.js           ← Worker（Advanced Mode）：接管全部请求；/api/* 走 KV 权威剧情锁，其余交 ASSETS
├── index.html           ← 登录 / 注册 / 2FA 绑定 / 排行榜
├── game.html            ← 游戏主页面
├── js/engine.js         ← 前端渲染引擎（无解锁裁决权）
├── js/qr.js             ← 本地 QR 编码（离线生成 otpauth 二维码，不依赖第三方）
├── js/bg.js             ← 背景粒子
├── style.css            ← 暗金国风样式
└── story/               ← 71 个剧情节点，按章拆为 ch1/3/4/5/6/7/8.js + _meta.js
functions/               ← （已归档为 legacy-functions，不参与部署）
shared/progress.js       ← 解锁链单一事实源
tools/deploy.py          ← 备用：纯 Cloudflare API 部署（建 KV / 建项目 / 绑定 / Direct Upload；正式部署走 Wrangler）
.github/workflows/deploy.yml ← GitHub Actions 云端 runner 执行部署
```

## 部署链路
1. `git push origin main` 触发 Actions
2. runner 执行 `npx wrangler pages deploy dist --project-name=potato-game --branch=main`，用 `CF_TOKEN` 完成：
   - 建/复用 KV 命名空间 `POTATO_KV`
   - 建/复用 Pages 项目 `potato-game`
   - 把 KV 绑定到 production + preview
   - Direct Upload 上传 `dist/` 全部文件
3. 线上地址：`https://potato-game.pages.dev`

## 2FA：一人一码
每个账号注册时生成独立 160bit 密钥（32 位 Base32），并登记 `secret:<密钥>` 防重复；
otpauth 标签绑定 UID（`DouCheng:UID10001`），显式声明 SHA1 / 6 位 / 30 秒。
二维码由 `js/qr.js` 本地生成。验证码按 RFC6238 动态截断，归一化全角数字与空格，
允许 ±2 个周期（前后 60 秒）时钟偏差，会话内含用户快照以规避 KV 最终一致性延迟。

## 剧情解锁（服务端权威）
每次进入节点 / 做出选择 / 打完战斗，前端都向 `/api/step` 上报节点 req 与拟写标记；
服务端按 GATE 链逐项校验，前置未达成即返回 403 且拒绝写入标记，防止跳章与伪造进度。
