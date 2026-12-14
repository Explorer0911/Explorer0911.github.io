(function () {
  'use strict'

  const init = () => {
    const root = document.querySelector('[data-drill-tools]')
    if (!root || root.dataset.drillReady === '1') return
    root.dataset.drillReady = '1'

    const getNumber = name => {
      const node = root.querySelector('[data-drill-input="' + name + '"]')
      const value = Number(node && node.value)
      return Number.isFinite(value) ? value : 0
    }

    const getUnit = name => {
      const node = root.querySelector('[data-drill-unit="' + name + '"]')
      return node ? node.value : ''
    }

    let bitSyncing = false

    const setOut = (name, value, digits) => {
      const node = root.querySelector('[data-out="' + name + '"]')
      if (!node) return
      if (!Number.isFinite(value)) {
        node.textContent = '-'
        return
      }
      node.textContent = format(value, digits)
    }

    const format = (value, digits) => {
      const abs = Math.abs(value)
      if (abs !== 0 && (abs < 0.001 || abs >= 1000000)) return value.toExponential(4)
      return value.toLocaleString('zh-CN', {
        maximumFractionDigits: digits,
        minimumFractionDigits: 0
      })
    }

    const ropToMeterPerSecond = () => {
      const value = getNumber('rop')
      const unit = getUnit('rop')
      if (unit === 'm_s') return value
      if (unit === 'mm_s') return value / 1000
      if (unit === 'ft_h') return value * 0.3048 / 3600
      return value / 3600
    }

    const accelToMeterPerSecondSquared = () => {
      const value = getNumber('accel')
      const unit = getUnit('accel')
      if (unit === 'g') return value * 9.80665
      if (unit === 'ft_s2') return value * 0.3048
      return value
    }

    const getBitMmInput = () => root.querySelector('[data-drill-input="bit_mm"]')

    const getBitInInput = () => root.querySelector('[data-drill-input="bit_in"]')

    const formatForInput = value => {
      if (!Number.isFinite(value)) return ''
      return Number(value.toFixed(6)).toString()
    }

    const syncBitInputs = source => {
      if (bitSyncing) return
      const mmInput = getBitMmInput()
      const inInput = getBitInInput()
      if (!mmInput || !inInput) return

      bitSyncing = true
      if (source === 'bit_in') {
        const inches = Number(inInput.value)
        if (Number.isFinite(inches)) mmInput.value = formatForInput(inches * 25.4)
      } else {
        const millimeters = Number(mmInput.value)
        if (Number.isFinite(millimeters)) inInput.value = formatForInput(millimeters / 25.4)
      }
      bitSyncing = false
    }

    const bitToMeter = () => getNumber('bit_mm') / 1000

    const wobToNewton = () => {
      const value = getNumber('wob')
      const unit = getUnit('wob')
      if (unit === 'N') return value
      if (unit === 'tf') return value * 9806.65
      if (unit === 'lbf') return value * 4.4482216153
      return value * 1000
    }

    const torqueToNewtonMeter = () => {
      const value = getNumber('torque')
      const unit = getUnit('torque')
      if (unit === 'Nm') return value
      if (unit === 'ftlbf') return value * 1.3558179483
      return value * 1000
    }

    const compute = () => {
      const rop = ropToMeterPerSecond()
      const rpm = getNumber('rpm')
      const revPerSecond = rpm / 60
      const radPerSecond = 2 * Math.PI * revPerSecond
      const period = revPerSecond > 0 ? 1 / revPerSecond : NaN
      const acceleration = accelToMeterPerSecondSquared()

      const bitDiameter = bitToMeter()
      const bitArea = Math.PI * bitDiameter * bitDiameter / 4
      const doc = revPerSecond > 0 ? rop / revPerSecond : NaN

      const wob = wobToNewton()
      const torque = torqueToNewtonMeter()
      const mseAxial = bitArea > 0 ? wob / bitArea : NaN
      const mseRotary = bitArea > 0 && rop > 0
        ? (2 * Math.PI * revPerSecond * torque) / (bitArea * rop)
        : NaN
      const mse = Number.isFinite(mseAxial) && Number.isFinite(mseRotary)
        ? mseAxial + mseRotary
        : NaN

      setOut('rop_m_s', rop, 8)
      setOut('rop_mm_s', rop * 1000, 6)
      setOut('rop_m_h', rop * 3600, 4)

      setOut('rpm_rev_s', revPerSecond, 6)
      setOut('rpm_rad_s', radPerSecond, 6)
      setOut('rpm_period', period, 6)

      setOut('accel_m_s2', acceleration, 6)
      setOut('accel_g', acceleration / 9.80665, 6)
      setOut('accel_mm_s2', acceleration * 1000, 3)

      setOut('bit_m', bitDiameter, 6)
      setOut('bit_area', bitArea, 8)
      setOut('bit_area_mm2', bitArea * 1000000, 2)

      setOut('doc_m_rev', doc, 8)
      setOut('doc_mm_rev', doc * 1000, 6)
      setOut('doc_in_rev', doc / 0.0254, 6)

      setOut('wob_n', wob, 2)
      setOut('wob_kn', wob / 1000, 4)
      setOut('wob_tf', wob / 9806.65, 6)
      setOut('wob_lbf', wob / 4.4482216153, 2)
      setOut('torque_nm', torque, 2)
      setOut('torque_knm', torque / 1000, 4)
      setOut('torque_ftlbf', torque / 1.3558179483, 2)
      setOut('mse_mpa', mse / 1000000, 4)
      setOut('mse_axial_mpa', mseAxial / 1000000, 4)
      setOut('mse_rotary_mpa', mseRotary / 1000000, 4)
    }

    const updatePresetActiveState = () => {
      const inInput = getBitInInput()
      const currentIn = inInput ? Number(inInput.value) : NaN
      root.querySelectorAll('[data-bit-preset]').forEach(button => {
        const presetVal = Number(button.getAttribute('data-bit-preset'))
        const active = Number.isFinite(currentIn) && Math.abs(currentIn - presetVal) < 1e-4
        button.classList.toggle('is-active', active)
      })
    }

    const copyText = async text => {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text)
        return
      }
      const helper = document.createElement('textarea')
      helper.value = text
      helper.setAttribute('readonly', '')
      helper.style.position = 'fixed'
      helper.style.opacity = '0'
      document.body.appendChild(helper)
      helper.select()
      document.execCommand('copy')
      helper.remove()
    }

    const setupCopyCards = () => {
      root.querySelectorAll('.drill-result').forEach(card => {
        if (!card.querySelector('[data-out]')) return
        card.setAttribute('tabindex', '0')
        card.setAttribute('role', 'button')
        card.setAttribute('title', '点击复制数值')
        if (!card.querySelector('.drill-result__hint')) {
          const hint = document.createElement('span')
          hint.className = 'drill-result__hint'
          hint.setAttribute('aria-hidden', 'true')
          hint.textContent = '复制'
          card.appendChild(hint)
        }
      })
    }

    const triggerCardCopy = async card => {
      const out = card && card.querySelector('[data-out]')
      const value = out ? out.textContent.trim() : ''
      if (!value || value === '-') return
      const hint = card.querySelector('.drill-result__hint')
      try {
        await copyText(value)
        card.classList.add('is-copied')
        if (hint) hint.textContent = '已复制'
        window.setTimeout(() => {
          card.classList.remove('is-copied')
          if (hint) hint.textContent = '复制'
        }, 1400)
      } catch {
        if (hint) hint.textContent = '复制失败'
        window.setTimeout(() => {
          if (hint) hint.textContent = '复制'
        }, 1400)
      }
    }

    root.addEventListener('click', event => {
      const preset = event.target.closest('[data-bit-preset]')
      if (preset) {
        const inInput = getBitInInput()
        if (inInput) {
          inInput.value = preset.getAttribute('data-bit-preset') || ''
          syncBitInputs('bit_in')
          compute()
          updatePresetActiveState()
        }
        return
      }

      const resultCard = event.target.closest('.drill-result')
      if (resultCard) triggerCardCopy(resultCard)
    })

    root.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      const resultCard = event.target.closest('.drill-result')
      if (!resultCard) return
      event.preventDefault()
      triggerCardCopy(resultCard)
    })

    root.addEventListener('input', event => {
      const input = event.target.closest('[data-drill-input]')
      if (input) syncBitInputs(input.getAttribute('data-drill-input'))
      updatePresetActiveState()
      compute()
    })

    root.addEventListener('change', event => {
      const input = event.target.closest('[data-drill-input]')
      if (input) syncBitInputs(input.getAttribute('data-drill-input'))
      updatePresetActiveState()
      compute()
    })

    setupCopyCards()
    syncBitInputs('bit_mm')
    updatePresetActiveState()
    compute()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
