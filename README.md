# 一个没有标准答案的地方

一个轻量、独立的 Vue 3 网站：随机提出一个问题，给思考留一点空间。项目与桌面端 WPF 程序分开，位于 `place-without-answers` 目录。

## 本地运行

需要 Node.js 20.19+ 或 22.12+。

```sh
pnpm install
pnpm dev
```

开发服务器默认地址为 `http://localhost:5173`。生产构建与类型检查：

```sh
pnpm build
pnpm preview
```

## 阿水本地 AI

阿水默认向 `http://localhost:11434/api/chat` 发送非流式请求，模型为 `gemma4:e2b-it-q4_K_M`。服务地址、模型、超时与中英文系统提示统一放在 `src/config/ai.ts`。

1. 启动阿水所连接的本地 AI 服务，并确保已准备好配置中的模型。
2. 运行开发服务器并在浏览器打开页面。
3. 如果浏览器因跨域策略阻止请求，在本地 AI 服务中允许当前网站来源（开发模式通常为 `http://localhost:5173`），然后重启服务。

浏览和更换题目不依赖 AI。阿水服务不可用时，评论区域会显示本地化错误；用户输入不会发送到第三方服务。

## 每日生活问题

- 页面每天会请求本机 Gemma 生成一个贴近日常生活的问题，并按日期和语言缓存在当前浏览器中。
- 生成失败时会从站内生活问题中随机展示一个；浏览、换题和填写想法均不需要新闻服务。
- 问题与短评都只通过本机 `http://localhost:11434/api/chat` 生成，不接入新闻源。公网访客要使用 AI，仍需在自己的电脑运行本机模型，或另行部署受保护的推理服务。

## 每日访问统计

网站未配置时不会加载统计脚本。网站有正式域名后，可以接入 Umami Cloud 查看每日独立访客和页面访问量：

1. 在 Umami Cloud 添加正式网站并取得 Website ID。
2. 复制 `.env.example` 为 `.env.production`，填写 `VITE_UMAMI_WEBSITE_ID` 和 `VITE_UMAMI_DOMAINS`。域名只填主机名，不带协议或路径；多个域名用逗号分隔。
3. 重新执行 `pnpm build` 并部署，然后在 Umami 面板查看每日访客。

统计只会在正式构建、Website ID 已配置且当前域名匹配时加载；开发环境和未配置域名不会发送统计请求。只统计页面访问，不采集输入、问题答案或 AI 回复。投放广告时可进一步给广告链接添加 UTM 参数，区分流量来源。

## 内容与偏好

- 双语问题在 `src/data/questions.json` 中维护；页脚短句在 `src/data/quotes.json`。
- 中英文界面文案位于 `src/i18n/`。
- 语言与主题选择保存在浏览器 `localStorage`；主题首次默认跟随系统。
- 输入与当前思考保存在当前页面状态，切换语言、主题或关于页面不会清空。

## 技术

Vue 3、TypeScript、Vite、Tailwind CSS 4、Vue I18n、Lucide Vue Next、VueUse。布局采用移动端优先的自定义 CSS；不依赖账号、数据库、云端 AI 或第三方密钥。
