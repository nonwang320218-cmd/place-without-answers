export function initializeAnalytics() {
  if (!import.meta.env.PROD) return

  const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID?.trim()
  const domains = (import.meta.env.VITE_UMAMI_DOMAINS ?? '')
    .split(',')
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean)

  if (!websiteId || !domains.includes(window.location.hostname.toLowerCase())) return
  if (document.querySelector('script[data-umami-analytics]')) return

  const script = document.createElement('script')
  script.src = 'https://cloud.umami.is/script.js'
  script.async = true
  script.dataset.umamiAnalytics = 'true'
  script.dataset.websiteId = websiteId
  script.dataset.domains = domains.join(',')
  document.head.append(script)
}
