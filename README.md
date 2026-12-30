# 两个人的小星球

只属于两个人的手帐风 PWA 小游戏：iPhone 用 Safari 打开链接，添加到主屏幕，第一次联网缓存后就能离线玩，进度存在本机。

## 怎么玩（v1）

- **星球**：每天签到领金币；用金币升级小屋、花园、观星台、扭蛋机（各 3 级）。
- **玩耍**：两个小游戏。
  - 抓大鹅：点亮的球飞进 7 个槽位，三个一样的消掉，清空就过关。每过一关 +40，每天上限 80。槽位满了就输，道具是移出、撤回、洗牌，用完可以花 20 金币再要一个。
  - 翻牌配对：每对 +5，12 步内通关再 +20，每天上限 100。
- **回忆**：小屋升级、星球升级会解锁信；纪念日当天有惊喜；扭蛋抽到的贴纸在贴纸册里。
- **设置**：纪念日、存档导出/导入、暗号锁、声音、自检。

全部升满大约两个多月。文案目前都是占位的（带「占位文案」标签），换成自己的见下一节。

## 本地预览

```bash
npm start                 # http://127.0.0.1:5173/
PORT=5180 npm start       # 端口被占用时换一个
```

没有构建步骤，也没有依赖，Node 只用来起一个静态服务器。

## 私密内容和暗号锁

信、星语、称呼、照片是私密内容，不明文进仓库。做法：

1. `npm run lock -- --init` 生成 `private/content.json` 模板（只要一次）。
2. 改 `private/content.json`：称呼、纪念日、每封信的文案和照片 id。
3. 照片放进 `private/photos/`，在 `photos` 里登记，例如 `"p1": "photos/p1.jpg"`；信的 `photo` 填对应的 id。`matchPhotos` 是翻牌配对拿哪几张照片当牌面（最多 8 张）。
4. `npm run lock`，输入暗号，生成 `content.private.enc`。
5. `npm run sw`，然后部署。

- `private/` 不会进 git；`content.private.enc` 是密文，跟着部署。没有暗号的人拿到文件也解不开。
- 暗号用一句话或一个词，别用纯数字（工具会拦）。
- 她第一次打开要输暗号，之后这台手机会记住；「设置 → 暗号锁」可以重新锁上。
- 暗号忘了就解不开了，所以 `private/` 要自己留一份备份。
- 现在仓库里的 `content.private.enc` 是测试包：占位文案加两张示例照片，暗号 `520520`。发布前换成自己的。
- 开发时删掉 `content.private.enc` 就不用暗号，直接用 `js/content.js` 里的占位内容。

## 目录

| 路径 | 作用 |
| --- | --- |
| `js/content.js` | **内容配置**：名字、纪念日、数值、回忆、惊喜、星语、贴纸、牌面 |
| `js/store.js` | 存档：读写、校验、导出、导入。存档结构变了就加 `SAVE_VERSION` |
| `js/state.js` | 当前存档和当前标签页，改完存档统一重画 |
| `js/economy.js` | 数值规则：签到奖励、地块等级、每日上限 |
| `js/planet.js` | 星球页、地块抽屉、签到、安装引导 |
| `js/letters.js` | 信箱：解锁判断、拆信、纪念册、贴纸册 |
| `js/play.js` | 玩耍页：游戏列表 |
| `js/goose.js` | 抓大鹅 |
| `js/goose-physics.js` | 抓大鹅的物理（纯计算，Node 里也能跑） |
| `js/goose-level.js` | 抓大鹅的牌面和每关配置 |
| `js/match.js` | 翻牌配对 |
| `js/gacha.js` | 扭蛋 |
| `js/settings.js` | 设置页、存档导出导入、自检 |
| `js/vault.js` | 暗号锁：取私密包、派生密钥、解密、照片 |
| `js/sfx.js` | 音效（现场合成，没有音频文件） |
| `js/ui.js` / `js/pwa.js` | 通用小部件 / Service Worker、安装判断、自检 |
| `css/style.css` | 手帐风样式 |
| `sw.js` | 离线缓存清单，**自动生成，不要手改** |
| `tools/gen-sw.mjs` | 生成 `sw.js`。改了任何游戏文件都要重新生成，`npm start` 会自动做 |
| `tools/make-icons.mjs` | 画应用图标，`npm run icons` |
| `tools/lock.mjs` | 加密私密内容，`npm run lock` |
| `tools/make-splash.mjs` | 画 iPhone 启动图并更新 `index.html`，`npm run splash` |
| `splash/` | 启动图（不进离线缓存） |
| `content.private.enc` | 加密后的私密内容，**自动生成** |
| `private/` | 私密内容的明文，不进 git |
| `serve.mjs` | 本地预览服务器 |

## 部署

上传到任意免费静态托管（GitHub Pages、Cloudflare Pages、Netlify），只要这些文件：

```
index.html  manifest.webmanifest  sw.js  content.private.enc  css/  js/  icons/  splash/
```

部署前先跑一次 `npm run sw`，保证 `sw.js` 是最新的。放在子目录（比如 `https://xxx.github.io/little-planet/`）也能直接用，所有路径都是相对的。

## iPhone 上怎么装

1. 用 Safari 打开游戏链接。
2. 点地址栏旁边的「•••」→「分享」→ 往下滑找到「添加到主屏幕」→「添加」。
3. 从桌面图标打开。第一次需要联网，缓存完以后断网也能玩。

在微信等 App 内置浏览器里打开时，游戏会提示先去 Safari。

删掉主屏图标重装会丢进度，所以游戏里「设置 → 存档」可以导出文件或存档码。

## 真机自检

游戏里「设置 → 自检」会显示：是不是主屏独立窗口、现在有没有网、Service Worker 版本、预缓存是否齐全、存储用量、存档大小。

## 调试

抓大鹅的每一局是随机的。网址后面加 `?seed=123` 可以让每一局可复现，排查问题时用。
