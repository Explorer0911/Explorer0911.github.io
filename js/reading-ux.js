(function () {
  'use strict'

  const normalizePath = rawPath => {
    let pathname = String(rawPath || '').trim()
    if (!pathname) return '/'
    try {
      pathname = new URL(pathname, window.location.origin).pathname
    } catch {
      // Keep raw pathname when URL parsing fails.
    }
    try {
      pathname = decodeURIComponent(pathname)
    } catch {
      // Keep undecoded pathname if malformed percent-encoding appears.
    }
    pathname = pathname.replace(/\/index\.html$/i, '/').toLowerCase()
    if (!pathname.startsWith('/')) pathname = '/' + pathname
    if (pathname !== '/' && !pathname.endsWith('/')) pathname += '/'
    return pathname
  }

  const highlightContainer = (container, currentPath) => {
    if (!container) return
    const links = [...container.querySelectorAll('a.site-page[href]')]
    links.forEach(link => {
      link.classList.remove('is-current')
      link.removeAttribute('aria-current')
    })
    container.querySelectorAll('.site-page.group.is-current').forEach(group => {
      group.classList.remove('is-current')
    })

    let bestLink = null
    let bestLength = -1

    for (const link of links) {
      const linkPath = normalizePath(link.getAttribute('href'))
      const isMatch = linkPath === '/'
        ? currentPath === '/'
        : (currentPath === linkPath || currentPath.startsWith(linkPath))
      if (isMatch && linkPath.length > bestLength) {
        bestLink = link
        bestLength = linkPath.length
      }
    }

    if (!bestLink) return
    bestLink.classList.add('is-current')
    bestLink.setAttribute('aria-current', 'page')

    const childMenu = bestLink.closest('.menus_item_child')
    if (childMenu) {
      const parentItem = childMenu.closest('.menus_item')
      const group = parentItem && parentItem.querySelector(':scope > .site-page.group')
      if (group) group.classList.add('is-current')
    }
  }

  const highlightCurrentNav = () => {
    const currentPath = normalizePath(window.location.pathname)
    highlightContainer(document.querySelector('#nav'), currentPath)
    highlightContainer(document.querySelector('#sidebar-menus'), currentPath)
  }

  let rafId = 0
  let progressBar = null
  let scrollBound = false

  const updateReadingProgress = () => {
    rafId = 0
    if (!progressBar) return

    const article = document.querySelector('#post') || document.querySelector('#article-container')
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0
    let ratio = 0

    if (article) {
      const rect = article.getBoundingClientRect()
      const articleTop = rect.top + scrollTop
      const scrollable = Math.max(1, article.offsetHeight - window.innerHeight * 0.6)
      ratio = (scrollTop - articleTop + window.innerHeight * 0.15) / scrollable
    } else {
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      ratio = scrollTop / scrollable
    }

    const clamped = Math.max(0, Math.min(1, ratio))
    progressBar.style.transform = 'scaleX(' + clamped.toFixed(4) + ')'
  }

  const scheduleProgressUpdate = () => {
    if (!progressBar || rafId) return
    const raf = window.requestAnimationFrame || (fn => window.setTimeout(fn, 16))
    rafId = raf(updateReadingProgress)
  }

  const initReadingProgress = () => {
    const isPost = Boolean(
      document.querySelector('#body-wrap.post') || document.querySelector('#post #article-container')
    )
    const existing = document.querySelector('#reading-progress')

    if (!isPost) {
      if (existing) existing.remove()
      progressBar = null
      return
    }

    let container = existing
    if (!container) {
      container = document.createElement('div')
      container.id = 'reading-progress'
      container.setAttribute('aria-hidden', 'true')
      const bar = document.createElement('div')
      bar.id = 'reading-progress__bar'
      container.appendChild(bar)
      document.body.prepend(container)
    }

    progressBar = container.querySelector('#reading-progress__bar')
    updateReadingProgress()

    if (!scrollBound) {
      scrollBound = true
      window.addEventListener('scroll', scheduleProgressUpdate, { passive: true })
      window.addEventListener('resize', scheduleProgressUpdate, { passive: true })
    }
  }

  const init = () => {
    highlightCurrentNav()
    initReadingProgress()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }

  document.addEventListener('pjax:complete', init)
})()
