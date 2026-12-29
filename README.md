# 两个人的小星球

只属于两个人的手帐风 PWA 小游戏：iPhone 用 Safari 打开链接，添加到主屏幕，第一次联网缓存后就能离线玩，进度存在本机。

现在是 **v0 交付验证版**，只验证三件事：装到主屏、断网能玩、存档能导出。玩法和内容后面再填。

## 本地预览

```bash
npm start                 # http://127.0.0.1:5173/
PORT=5180 npm start       # 端口被占用时换一个
```

没有构建步骤，也没有依赖，Node 只用来起一个静态服务器。

## 目录

| 路径 | 作用 |
| --- | --- |
| `js/content.js` | 内容配置：标题、纪念日等，改这里 |
| `js/store.js` | 存档：读写、校验、导出、导入 |
| `js/pwa.js` | Service Worker 注册、安装判断、自检 |
| `js/app.js` | 页面和交互 |
| `css/style.css` | 手帐风样式 |
| `sw.js` | 离线缓存清单，**自动生成，不要手改** |
| `tools/gen-sw.mjs` | 生成 `sw.js`。改了任何游戏文件都要重新生成，`npm start` 会自动做 |
| `tools/make-icons.mjs` | 画应用图标，`npm run icons` |
| `serve.mjs` | 本地预览服务器 |

## 部署

上传到任意免费静态托管（GitHub Pages、Cloudflare Pages、Netlify），只要这些文件：

```
index.html  manifest.webmanifest  sw.js  css/  js/  icons/
```

部署前先跑一次 `npm run sw`，保证 `sw.js` 是最新的。放在子目录（比如 `https://xxx.github.io/little-planet/`）也能直接用，所有路径都是相对的。

## iPhone 上怎么装

1. 用 Safari 打开游戏链接。
2. 点底部「分享」→ 往下滑找到「添加到主屏幕」→ 点「添加」。
3. 从桌面图标打开。第一次需要联网，缓存完以后断网也能玩。

删掉主屏图标重装会丢进度，所以游戏里「设置 → 存档」可以导出文件或存档码。

## 真机自检

游戏里「设置 → 自检」会显示：是不是主屏独立窗口、现在有没有网、Service Worker 版本、预缓存是否齐全、存储用量、存档大小。
