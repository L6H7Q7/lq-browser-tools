# LQ 浏览器工具集

一个仓库，两种浏览器增强工具。**按需挑一个装就行，不用两个都装。**

## 📥 安装入口

### ① YouTube 评论翻译 · 去重修复版

> Chrome / Edge 浏览器扩展。修掉 YouTube 评论里「同一条评论译文出现两遍」的问题。

👉 **[点这里查看安装步骤](#-youtube-评论翻译去重修复版扩展)**

---

### ② 油猴脚本合集

> 需要先装 [Tampermonkey](https://www.tampermonkey.net/) 扩展，装好后点下面的链接会**直接弹出安装页面**。

| 脚本 | 作用 |
|---|---|
| 📥 [QQ 邮箱自动登录](https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/qqmail-oauth-auto.user.js) | QQ 邮箱网页版自动点击「允许」和头像登录，省去手动扫码 |
| 📥 [安卓网页强制横屏](https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/android-force-landscape.user.js) | 让安卓手机上不支持横屏的网页强制横屏全屏播放 |
| 📥 [llama-ui 对话多选删除](https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/llama-ui-multi-delete.user.js) | 给本地 llama.cpp 网页（127.0.0.1:8080）的对话列表加多选批量删除 |
| 📥 [llama-ui 思考开关](https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/llama-ui-thinking-toggle.user.js) | 在 llama.cpp 网页的模型选择器旁加「思考：开 / 关」开关，一键切换推理思考模式 |
| 📥 [YouTube 评论翻译（油猴移植版）](https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/youtube-comment-translator.user.js) | 把 ① 的功能搬进油猴，**手机上也能用** |

---

## ① YouTube 评论翻译去重修复版（扩展）

### 这是什么

原插件是 **YouTube™ Comment Translator Pro 1.17.3**（商店版）。
本版本在本地打了「译文去重」补丁：原版在评论区会出现同一条译文显示两遍的问题，这里修好了。

### 安装步骤

1. **下载本仓库的 ZIP**：[点此下载](https://github.com/L6H7Q7/lq-browser-tools/archive/refs/heads/main.zip)
2. 解压，找到里面的 `youtube-translator` 文件夹，**放到一个固定位置**（别删，删了扩展就失效）
3. 打开扩展管理页：
   - Edge：地址栏输入 `edge://extensions`
   - Chrome：地址栏输入 `chrome://extensions`
4. 打开右上角的「开发者模式」
5. 点「加载解压缩的扩展程序」，选择刚才那个 `youtube-translator` 文件夹
6. **禁用商店里的原版插件**，避免两个版本同时翻译

### 为什么不能一键安装

Chrome / Edge 出于安全限制，**不允许从网页链接直接安装未上架商店的扩展**。只能手动「加载解压缩的扩展」。

### 注意

- 扩展 ID 与商店版不同，语言等设置需要重新设置
- 不会随商店自动更新；原插件升级后如需跟进，可重新对 `Translator.*.js` 打同样的补丁
- 本仓库仅用于个人学习与技术研究，原插件著作权归其作者所有

---

## ② 油猴脚本（Tampermonkey）

### 使用前提

先安装 [Tampermonkey](https://www.tampermonkey.net/) 浏览器扩展。

### 安装方法

直接点上方的「📥 安装」链接即可，Tampermonkey 会自动拦截并弹出安装页面，点「安装」完成。

### 脚本说明

**qqmail-oauth-auto.user.js**
QQ 邮箱网页版自动登录，自动点击「允许」和头像。

**android-force-landscape.user.js**
让某些在安卓手机上无法横屏的网页强制横屏播放，已实测可用。

**llama-ui-multi-delete.user.js**
给本地 llama.cpp 网页（`127.0.0.1:8080` / `localhost:8080`）的左侧对话列表加「多选删除」：点左下角按钮进入多选模式，点对话勾选，再点「删除选中」批量删掉（删除前有确认框）。直接读写浏览器的 IndexedDB（`LlamaUi`），删除后自动刷新页面。

**llama-ui-thinking-toggle.user.js**
给本地 llama.cpp 网页（`127.0.0.1:8080` / `localhost:8080`）的模型选择器左侧加一个「思考：开 / 关」开关，点一下切换，状态存在 localStorage 里，刷新不丢。原理是拦截页面发往 `/v1/chat/completions` 的请求：关闭思考时注入 `reasoning_effort: none` 与 `enable_thinking: false`，开启时移除这些参数。默认关闭——实测 Gemma 4 12B 这类模型开启思考后，回复慢 5~10 倍、token 消耗翻倍，而对视觉判断的准确率没有提升。

**youtube-comment-translator.user.js**

把 ① 那个 YouTube 评论翻译扩展（去重修复版）整个搬进了油猴脚本，主要给**手机**用：
安卓版 Edge 虽然有官方扩展目录（里面有 Tampermonkey），但不支持「加载解压缩的扩展」，装不了 ①。

三个版本按需选一个（**同时只能装一个**，装多了会重复翻译）：

| 版本 | 大小 | 包含功能 | 建议 |
|---|---|---|---|
| `youtube-comment-translator.user.js` | 7.4 MB | 全部（评论翻译 + 输入框翻译 + 评论框翻译按钮 + 直播聊天翻译） | 电脑用 |
| `youtube-comment-translator-mobile.user.js` | 4.3 MB | 评论翻译 + 直播聊天翻译（去掉两个「写评论」模块） | 手机，需要直播聊天翻译 |
| `youtube-comment-translator-lite.user.js` | 1.2 MB | 只有「评论区翻译」 | **手机首选**，装得最快 |

手机上安装要点：

1. **先开开发者模式**：`edge://extensions` → 打开「开发者模式」开关（安卓版 Edge 必须开，桌面版是「允许用户脚本」开关）
2. 装好 Tampermonkey 后，点上方表格里的「📥 安装」链接
3. 7 MB 的版本手机上可能卡在安装中转页，建议先用 1.2 MB 的 `lite` 版
4. 打开 `youtube.com` 的**桌面版网页**（不是 `m.youtube.com`），滚到评论区，译文会出现在每条评论下方

直链（想装某个版本直接把对应文件名换掉）：

- `https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/youtube-comment-translator-lite.user.js`
- `https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/youtube-comment-translator-mobile.user.js`

注意事项：

- 翻译走 Google / 微软 / Yandex 接口，手机需要能访问这些服务
- 只适配桌面版页面结构，移动版 `m.youtube.com` 的评论区 DOM 不一样，不保证可用

---

## 更新记录

- 2026-11-14：创建本仓库，合并原 `youtube-comment-translate-fixed` 与 `Ai.Codex-Tampermonkey` 两个仓库
- 2026-11-17：新增 llama-ui 对话多选删除脚本
- 2026-11-17：新增 llama-ui 思考开关脚本
- 2026-11-26：新增 YouTube 评论翻译的油猴移植版（手机可用）
