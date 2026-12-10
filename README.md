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

## Cloudflare Workers AI

网站和 `/api/ai` 接口由同一个 Cloudflare Worker 提供。AI 模型通过 Worker 的 Workers AI binding 调用，浏览器不会接触 Cloudflare API Token。默认模型为 `@cf/zai-org/glm-4.7-flash`，可在 `wrangler.jsonc` 的 `AI_MODEL` 中调整。

首次部署前：

1. 安装依赖并登录 Cloudflare：`pnpm install`、`pnpm exec wrangler login`。
2. 在 Cloudflare 账户启用 Workers AI，并确认账户有 Workers AI 使用额度。
3. 运行 `pnpm deploy`，构建网站并部署 Worker。部署完成后，Wrangler 会显示网站地址。

GitHub Actions 自动部署需要在仓库设置以下 Actions secrets：`CLOUDFLARE_API_TOKEN`（具有 Workers Scripts 编辑权限及 Workers AI 使用权限的 API Token）和 `CLOUDFLARE_ACCOUNT_ID`。配置后，推送到 `main` 或手动运行 “Deploy to Cloudflare Workers” 工作流即可部署。不要把 API Token 写入代码或 `VITE_` 环境变量。

本地可以用 Ollama 测试，不需要把请求发到 Cloudflare。安装并启动 Ollama，下载模型后，将 `.dev.vars.example` 复制为 `.dev.vars`（该文件已被 Git 忽略）；默认配置使用 `gemma4:e2b-it-q4_K_M`。然后在一个终端运行 `pnpm exec wrangler dev --port 8787`，另一个终端运行 `pnpm dev`；Vite 会把 `/api` 请求代理给 Worker，Worker 再调用 `http://127.0.0.1:11434`。

若要改用 Cloudflare Workers AI 本地开发，删除 `.dev.vars` 或将 `AI_PROVIDER` 改为 `cloudflare`。此时请求会远程调用 Cloudflare 并产生正常用量费用，需要已登录且账户已启用 Workers AI。

浏览和更换题目不依赖 AI。阿水服务不可用时，评论区域会显示本地化错误。提交的想法和问题会发送到 Cloudflare Workers AI 生成短评，不会发送给网站访问统计服务。

## 每日生活问题

- 页面每天会请求 Cloudflare Workers AI 生成一个贴近日常生活的问题，并按日期和语言缓存在当前浏览器中。
- 每日问题和三条互不重复的 AI 快捷回答会在同一次请求中生成，并按日期和语言一起缓存；切换到题库问题时会按题目生成选项，失败则使用通用选项。
- 生成失败时会从站内生活问题中随机展示一个；浏览、换题和填写想法均不需要新闻服务。
- 问题与短评都通过同源 `/api/ai` 接口生成，不接入新闻源。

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

Vue 3、TypeScript、Vite、Tailwind CSS 4、Vue I18n、Lucide Vue Next、VueUse、Cloudflare Workers AI。布局采用移动端优先的自定义 CSS；不依赖账号或数据库。
