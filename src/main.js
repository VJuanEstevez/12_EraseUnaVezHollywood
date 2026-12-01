import { elementByName, totalElements, totalRecipes } from './game/recipes.js'
import { clearBoard } from './game/boardApi.js'
import { initBoard } from './ui/board.js'
import { initAuditorium } from './ui/auditorium.js'
import { initCatalog } from './ui/catalog.js'
import { initHistoryPanel } from './ui/historyPanel.js'
import { initNavigation } from './ui/navigation.js'
import { initWelcome } from './ui/welcome.js'
import * as store from './ui/store.js'
import { on as busOn } from './ui/bus.js'

const dom = {
  liveRegion: document.querySelector('#live-region'),
  footerTotals: document.querySelector('#footer-totals'),
  clearButton: document.querySelector('#clear-screen'),
}

let announceTimer = null

/** Escribe en la región viva borrando antes: los lectores repiten el mensaje aunque sea igual. */
function announce(message) {
  clearTimeout(announceTimer)
  dom.liveRegion.textContent = ''
  announceTimer = setTimeout(() => {
    dom.liveRegion.textContent = message
  }, 60)
}

function clearTheater() {
  clearBoard()
  announce('Pantalla de cine limpia.')
}

function setClearEnabled({ count }) {
  if (dom.clearButton) dom.clearButton.disabled = count === 0
}

/* ── Eventos de la pantalla de cine ─────────────────────── */

busOn('combine:success', ({ result, isNew }) => {
  const element = elementByName.get(result)
  announce(
    isNew
      ? `¡Nuevo elemento! ${element.name}. ${element.description}`
      : `Combinación correcta: ${element.name}.`,
  )
})

busOn('combine:failure', ({ a, b, wasKnown }) => {
  announce(
    wasKnown
      ? `${a} y ${b} ya los habías probado sin resultado.`
      : `${a} y ${b} todavía no forman nada.`,
  )
})

busOn('element:placed', ({ name }) => {
  announce(`Elemento ${name} colocado en la pantalla de cine.`)
})

busOn('board:change', setClearEnabled)

/* ── Arranque ───────────────────────────────────────────── */

function boot() {
  dom.footerTotals.textContent = `${totalElements} elementos · ${totalRecipes} combinaciones`

  store.load()
  initBoard()
  initAuditorium()
  initNavigation({
    onClear: clearTheater,
    onReset: () => {
      const confirmed = window.confirm('¿Reiniciar todo el progreso? Se perderán los elementos descubiertos.')
      if (!confirmed) return
      store.reset()
      clearBoard()
      announce('Progreso reiniciado. Vuelves a empezar con Persona, Cámara y Guion.')
    },
  })
  initHistoryPanel()
  initCatalog()
  initWelcome()

  dom.clearButton?.addEventListener('click', clearTheater)
  setClearEnabled({ count: 0 })
}

boot()

/* ── Service Worker (PWA) ─────────────────────────────── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW registration failed', err))
  })
}

/* ── Botón de instalación ─────────────────────────────── */
let deferredPrompt = null
const installButton = document.querySelector('#install-app')

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  deferredPrompt = event
  if (installButton) installButton.hidden = false
})

installButton?.addEventListener('click', async () => {
  if (!deferredPrompt) return
  deferredPrompt.prompt()
  await deferredPrompt.userChoice
  deferredPrompt = null
  if (installButton) installButton.hidden = true
})

window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  if (installButton) installButton.hidden = true
})
