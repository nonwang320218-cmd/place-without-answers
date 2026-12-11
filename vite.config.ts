import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { HttpsProxyAgent } from 'https-proxy-agent'
import { defineConfig, loadEnv } from 'vite'

const productionWorker = 'https://place-without-answers.nonwang320218.workers.dev'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || productionWorker
  const httpsProxy = env.VITE_HTTPS_PROXY || env.HTTPS_PROXY || env.https_proxy
  const apiProxyAgent = apiProxyTarget.startsWith('https:') && httpsProxy
    ? new HttpsProxyAgent(httpsProxy)
    : undefined

  if (command === 'serve')
    console.info(
      `[vite] API proxy: /api/ai -> ${apiProxyTarget}/api/ai` +
      (apiProxyAgent ? ` via ${httpsProxy}` : ''),
    )

  return {
    plugins: [vue(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
          ...(apiProxyAgent ? { agent: apiProxyAgent } : {}),
        },
      },
    },
  }
})
