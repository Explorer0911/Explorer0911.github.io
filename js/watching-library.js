(function () {
  const isAbsoluteUrl = value => /^https?:\/\//i.test(String(value || ''))

  const resolvePublicUrl = value => {
    const text = String(value || '').trim()
    if (!text) return ''
    if (isAbsoluteUrl(text)) return text

    try {
      return new URL(text, window.location.origin).toString()
    } catch (error) {
      return text
    }
  }

  const initWatchingHome = root => {
    if (!root || root.dataset.enhanced === 'true') return
    root.dataset.enhanced = 'true'

    const searchInput = root.querySelector('[data-watching-search]')
    const searchPanel = root.querySelector('[data-watch-search-panel]')
    const searchToggle = root.querySelector('[data-watch-search-toggle]')
    const resetButton = root.querySelector('[data-watch-reset]')
    const sortSelect = root.querySelector('[data-watching-sort]')
    const randomButton = root.querySelector('[data-watch-random]')
    const spotlight = root.querySelector('[data-watch-spotlight]')
    const listNode = root.querySelector('[data-watching-list]')
    const filtersNode = root.querySelector('[data-watching-filters]')
    const emptyState = root.querySelector('[data-watching-empty]')
    const blankState = root.querySelector('[data-watching-blank]')
    const countNode = root.querySelector('[data-watch-count]')
    const entryNodes = Array.from(root.querySelectorAll('[data-watch-entry]'))
    const params = new URLSearchParams(window.location.search)

    let activeFilter = 'all'
    let lastRandomHref = ''

    if (!entryNodes.length) {
      if (blankState) blankState.hidden = false
      if (emptyState) emptyState.hidden = true
      if (countNode) countNode.textContent = '0'
      return
    }

    const numAttr = (node, name) => {
      const value = Number(node && node.getAttribute(name))
      return Number.isFinite(value) ? value : 0
    }

    const applySort = () => {
      if (!listNode || !sortSelect) return
      const mode = sortSelect.value || 'default'
      const sorted = entryNodes.slice().sort((left, right) => {
        if (mode === 'rating-desc') {
          return (numAttr(right, 'data-rating') - numAttr(left, 'data-rating')) ||
            (numAttr(right, 'data-year') - numAttr(left, 'data-year')) ||
            (numAttr(left, 'data-order') - numAttr(right, 'data-order'))
        }
        if (mode === 'year-desc') {
          return (numAttr(right, 'data-year') - numAttr(left, 'data-year')) ||
            (numAttr(right, 'data-rating') - numAttr(left, 'data-rating')) ||
            (numAttr(left, 'data-order') - numAttr(right, 'data-order'))
        }
        if (mode === 'updated-desc') {
          return (numAttr(right, 'data-updated') - numAttr(left, 'data-updated')) ||
            (numAttr(right, 'data-year') - numAttr(left, 'data-year')) ||
            (numAttr(left, 'data-order') - numAttr(right, 'data-order'))
        }
        return numAttr(left, 'data-order') - numAttr(right, 'data-order')
      })
      sorted.forEach(node => listNode.appendChild(node))
    }

    const renderSpotlight = entry => {
      if (!spotlight || !entry) return
      const title = entry.getAttribute('data-title') || ''
      const href = entry.getAttribute('data-href') || '#'
      const cover = entry.getAttribute('data-cover') || ''
      const year = entry.getAttribute('data-year') || ''
      const badge = entry.getAttribute('data-badge') || ''
      const genre = entry.getAttribute('data-filter') || ''
      const metaText = [genre, year && year !== '0' ? year : '', badge].filter(Boolean).join(' · ')

      spotlight.replaceChildren()

      if (cover) {
        const posterWrap = document.createElement('a')
        posterWrap.className = 'watch-spotlight__poster'
        posterWrap.href = href
        const img = document.createElement('img')
        img.src = cover
        img.alt = title
        posterWrap.appendChild(img)
        spotlight.appendChild(posterWrap)
      }

      const body = document.createElement('div')
      body.className = 'watch-spotlight__body'

      const eyebrow = document.createElement('span')
      eyebrow.className = 'watch-spotlight__eyebrow'
      eyebrow.textContent = '今日随机推荐'
      body.appendChild(eyebrow)

      const heading = document.createElement('h3')
      heading.className = 'watch-spotlight__title'
      heading.textContent = title
      body.appendChild(heading)

      if (metaText) {
        const meta = document.createElement('p')
        meta.className = 'watch-spotlight__meta'
        meta.textContent = metaText
        body.appendChild(meta)
      }

      const actions = document.createElement('div')
      actions.className = 'watch-spotlight__actions'

      const detailLink = document.createElement('a')
      detailLink.className = 'watch-spotlight__btn watch-spotlight__btn--primary'
      detailLink.href = href
      detailLink.textContent = '查看详情'
      actions.appendChild(detailLink)

      const againBtn = document.createElement('button')
      againBtn.type = 'button'
      againBtn.className = 'watch-spotlight__btn'
      againBtn.setAttribute('data-watch-random-again', '')
      againBtn.textContent = '换一部'
      againBtn.addEventListener('click', pickRandomEntry)
      actions.appendChild(againBtn)

      const closeBtn = document.createElement('button')
      closeBtn.type = 'button'
      closeBtn.className = 'watch-spotlight__close'
      closeBtn.setAttribute('data-watch-spotlight-close', '')
      closeBtn.setAttribute('aria-label', '关闭推荐')
      closeBtn.textContent = '收起'
      closeBtn.addEventListener('click', () => {
        spotlight.hidden = true
      })
      actions.appendChild(closeBtn)

      body.appendChild(actions)
      spotlight.appendChild(body)
      spotlight.hidden = false
    }

    const pickRandomEntry = () => {
      const visible = entryNodes.filter(entry => !entry.classList.contains('is-hidden'))
      if (!visible.length) {
        if (spotlight) spotlight.hidden = true
        return
      }
      const pool = visible.length > 1
        ? visible.filter(entry => (entry.getAttribute('data-href') || '') !== lastRandomHref)
        : visible
      const chosen = pool[Math.floor(Math.random() * pool.length)] || visible[0]
      lastRandomHref = chosen.getAttribute('data-href') || ''
      renderSpotlight(chosen)
    }

    const syncUrlState = () => {
      if (!window.history || typeof window.history.replaceState !== 'function') return
      try {
        const nextUrl = new URL(window.location.href)
        if (activeFilter && activeFilter !== 'all') nextUrl.searchParams.set('genre', activeFilter)
        else nextUrl.searchParams.delete('genre')
        if (sortSelect && sortSelect.value && sortSelect.value !== 'default') nextUrl.searchParams.set('sort', sortSelect.value)
        else nextUrl.searchParams.delete('sort')
        const keyword = searchInput && searchInput.value ? searchInput.value.trim() : ''
        if (keyword) nextUrl.searchParams.set('q', keyword)
        else nextUrl.searchParams.delete('q')
        nextUrl.searchParams.delete('keyword')
        window.history.replaceState(null, '', nextUrl.pathname + nextUrl.search + nextUrl.hash)
      } catch {
        // Ignore history restrictions.
      }
    }

    if (sortSelect) {
      const initialSort = (params.get('sort') || '').trim()
      if (initialSort && Array.from(sortSelect.options).some(opt => opt.value === initialSort)) {
        sortSelect.value = initialSort
        applySort()
      }
      sortSelect.addEventListener('change', () => {
        applySort()
        syncUrlState()
      })
    }

    if (randomButton) {
      randomButton.addEventListener('click', pickRandomEntry)
    }

    const updateCount = visibleCount => {
      if (countNode) countNode.textContent = String(visibleCount)
      if (emptyState) emptyState.hidden = visibleCount !== 0
      if (blankState) blankState.hidden = true
    }

    const getEntryGenres = entry => {
      const raw = entry.dataset.genres || ''
      if (raw) return raw.split('|').map(item => item.trim()).filter(Boolean)
      return entry.dataset.filter ? [entry.dataset.filter] : []
    }

    const applyFilters = () => {
      const keyword = (searchInput && searchInput.value ? searchInput.value : '').trim().toLowerCase()
      let visibleCount = 0

      entryNodes.forEach(entry => {
        const text = (entry.dataset.search || '').toLowerCase()
        const entryGenres = getEntryGenres(entry)
        const matchedFilter = activeFilter === 'all' || entryGenres.includes(activeFilter)
        const matchedKeyword = !keyword || text.indexOf(keyword) > -1
        const matched = matchedFilter && matchedKeyword

        entry.classList.toggle('is-hidden', !matched)
        if (matched) visibleCount += 1
      })

      if (resetButton) {
        resetButton.hidden = activeFilter === 'all' && !keyword
      }

      updateCount(visibleCount)
    }

    const toggleSearch = forceOpen => {
      if (!searchPanel || !searchToggle || !searchInput) return

      const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : searchPanel.hidden
      searchPanel.hidden = !shouldOpen
      searchToggle.classList.toggle('is-active', shouldOpen)

      if (shouldOpen) {
        searchInput.focus()
      } else if (searchInput.value) {
        searchInput.value = ''
        applyFilters()
        syncUrlState()
      }
    }

    if (searchInput) {
      const initialKeyword = (params.get('q') || params.get('keyword') || '').trim()
      if (initialKeyword) {
        searchInput.value = initialKeyword
        if (searchPanel && searchToggle) {
          searchPanel.hidden = false
          searchToggle.classList.add('is-active')
        }
      }

      searchInput.addEventListener('input', () => {
        applyFilters()
        syncUrlState()
      })
      searchInput.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          toggleSearch(false)
        }
      })
    }

    if (searchToggle) {
      searchToggle.addEventListener('click', () => {
        toggleSearch()
      })
    }

    const setActiveFilterButton = targetButton => {
      if (!filtersNode || !targetButton) return
      filtersNode.querySelectorAll('[data-filter]').forEach(node => {
        node.classList.toggle('is-active', node === targetButton)
      })
    }

    if (filtersNode) {
      const initialGenre = (params.get('genre') || '').trim()
      if (initialGenre) {
        let matchedBtn = Array.from(filtersNode.querySelectorAll('[data-filter]'))
          .find(node => node.getAttribute('data-filter') === initialGenre)
        if (!matchedBtn && entryNodes.some(entry => getEntryGenres(entry).includes(initialGenre))) {
          matchedBtn = document.createElement('button')
          matchedBtn.type = 'button'
          matchedBtn.className = 'watch-filter'
          matchedBtn.setAttribute('data-filter', initialGenre)
          matchedBtn.textContent = initialGenre
          filtersNode.appendChild(matchedBtn)
        }
        if (matchedBtn) {
          activeFilter = initialGenre
          setActiveFilterButton(matchedBtn)
        }
      }

      filtersNode.addEventListener('click', event => {
        const button = event.target.closest('[data-filter]')
        if (!button) return

        activeFilter = button.getAttribute('data-filter') || 'all'
        setActiveFilterButton(button)
        applyFilters()
        syncUrlState()
      })
    }

    if (resetButton) {
      resetButton.addEventListener('click', () => {
        activeFilter = 'all'
        if (searchInput) searchInput.value = ''
        if (filtersNode) {
          const allBtn = filtersNode.querySelector('[data-filter="all"]')
          if (allBtn) setActiveFilterButton(allBtn)
        }
        applyFilters()
        syncUrlState()
      })
    }

    applyFilters()
  }

  const initWatchingDetail = root => {
    if (!root || root.dataset.enhanced === 'true') return
    root.dataset.enhanced = 'true'

    root.addEventListener('click', async event => {
      const copyButton = event.target.closest('[data-copy]')
      if (copyButton) {
        const rawValue = copyButton.getAttribute('data-copy') || ''
        const value = resolvePublicUrl(rawValue)
        if (!value) return

        const originalText = copyButton.textContent

        try {
          await navigator.clipboard.writeText(value)
          copyButton.textContent = '已复制'
        } catch (error) {
          copyButton.textContent = '复制失败'
        }

        window.setTimeout(() => {
          copyButton.textContent = originalText
        }, 1600)
        return
      }

      const shuffleButton = event.target.closest('[data-watch-more-shuffle]')
      if (shuffleButton) {
        const section = shuffleButton.closest('[data-watch-side-section]')
        const randomPanel = section && section.querySelector('[data-watch-side-panel="random"]')
        if (!randomPanel) return
        const cards = Array.from(randomPanel.querySelectorAll('.film-more__card'))
        for (let i = cards.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1))
          const temp = cards[i]
          cards[i] = cards[j]
          cards[j] = temp
        }
        cards.forEach((card, index) => {
          card.hidden = index >= 6
          randomPanel.appendChild(card)
        })
        return
      }

      const tabButton = event.target.closest('[data-watch-side-tab]')
      if (!tabButton) return

      const section = tabButton.closest('[data-watch-side-section]')
      if (!section) return

      const target = tabButton.getAttribute('data-watch-side-tab') || ''
      section.querySelectorAll('[data-watch-side-tab]').forEach(button => {
        const active = button === tabButton
        button.classList.toggle('is-active', active)
        button.setAttribute('aria-selected', active ? 'true' : 'false')
      })
      section.querySelectorAll('[data-watch-side-panel]').forEach(panel => {
        panel.hidden = panel.getAttribute('data-watch-side-panel') !== target
      })
      const moreShuffle = section.querySelector('[data-watch-more-shuffle]')
      if (moreShuffle) {
        moreShuffle.hidden = target !== 'random'
      }
    })
  }

  const initWatching = () => {
    document.querySelectorAll('[data-watching-home]').forEach(initWatchingHome)
    document.querySelectorAll('[data-watching-detail]').forEach(initWatchingDetail)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWatching)
  } else {
    initWatching()
  }

  document.addEventListener('pjax:complete', initWatching)
})()
