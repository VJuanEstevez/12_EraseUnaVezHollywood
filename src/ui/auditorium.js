import { categories, elements } from '../game/recipes.js'
import { initSeatDrag } from './seatDrag.js'
import * as store from './store.js'

const list = document.querySelector('#elements-list')
const legend = document.querySelector('#category-legend')
const board = document.querySelector('#board')
const searchInput = document.querySelector('#seat-search')
const emptyState = document.querySelector('#search-empty')

/** Butaca (botón) de cada elemento. */
const seats = new Map()

let query = ''

const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function createLegend() {
  if (!legend) return
  for (const category of Object.values(categories)) {
    const item = document.createElement('li')
    item.className = 'category-legend__item'
    item.style.setProperty('--chip-color', category.color)

    const swatch = document.createElement('span')
    swatch.className = 'category-legend__swatch'
    const label = document.createElement('span')
    label.textContent = category.label
    item.append(swatch, label)
    legend.append(item)
  }
}

const folderByCategory = {
  director: 'directors',
  actor: 'actors',
  actress: 'actresses',
  film: 'films',
}

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

function seatImage(element) {
  const folder = folderByCategory[element.category]
  if (!folder) return null
  return new URL(`images/${folder}/${slug(element.name)}.avif`, document.baseURI).href
}

function createSeat(element) {
  const item = document.createElement('li')
  item.className = 'seat-cell'

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'seat is-locked'
  button.dataset.element = element.name
  button.style.setProperty('--chip-color', categories[element.category].color)
  button.disabled = true

  const label = document.createElement('span')
  label.className = 'seat__label'
  label.textContent = '?'
  button.append(label)

  const image = seatImage(element)
  if (image) {
    const img = document.createElement('img')
    img.className = 'seat__photo'
    img.alt = ''
    img.loading = 'lazy'
    img.src = image
    img.addEventListener('error', () => { console.warn('img failed', img.src); img.remove() })
    button.prepend(img)
  }

  button.setAttribute('aria-label', `Butaca sin descubrir de ${categories[element.category].label}`)
  item.append(button)
  seats.set(element.name, button)
  return item
}

/** Construye una única rejilla con todas las butacas seguidas. */
function buildGrid() {
  const categoryOrder = Object.keys(categories)
  const byCategory = {}
  for (const element of elements) {
    (byCategory[element.category] ??= []).push(element)
  }

  const sorted = []
  const handled = new Set()
  for (const category of categoryOrder) {
    if (handled.has(category)) continue
    if (category === 'actor' || category === 'actress') {
      const actors = (byCategory.actor ?? []).slice().sort((a, b) => a.name.localeCompare(b.name))
      const actresses = (byCategory.actress ?? []).slice().sort((a, b) => a.name.localeCompare(b.name))
      const max = Math.max(actors.length, actresses.length)
      for (let i = 0; i < max; i += 1) {
        if (actors[i]) sorted.push(actors[i])
        if (actresses[i]) sorted.push(actresses[i])
      }
      handled.add('actor')
      handled.add('actress')
      continue
    }
    sorted.push(...(byCategory[category] ?? []).slice().sort((a, b) => a.name.localeCompare(b.name)))
    handled.add(category)
  }

  const grid = document.createElement('ul')
  grid.className = 'seat-grid'
  grid.append(...sorted.map(createSeat))
  list.replaceChildren(grid)
}

/** Actualiza cada butaca. */
function render() {
  for (const element of elements) {
    const button = seats.get(element.name)
    const found = store.isDiscovered(element.name)
    button.disabled = !found
    button.classList.toggle('is-locked', !found)
    button.querySelector('.seat__label').textContent = found ? element.name : '?'
    button.title = found ? `${element.name} — ${element.description}` : 'Desconocido'
    const photo = button.querySelector('.seat__photo')
    if (photo) photo.hidden = !found
    if (found) button.removeAttribute('aria-label')
    else button.setAttribute('aria-label', `Butaca sin descubrir de ${categories[element.category].label}`)
  }

  applyFilter()
}

/* ── Buscador ────────────────────────────────────────────── */
function applyFilter() {
  const term = normalize(query.trim())
  const filtering = term.length > 0
  let visible = 0

  for (const element of elements) {
    const found = store.isDiscovered(element.name)
    const match = !filtering || (found && normalize(element.name).includes(term))
    seats.get(element.name).closest('.seat-cell').hidden = !match
    if (match) visible += 1
  }

  if (emptyState) emptyState.hidden = !(filtering && visible === 0)
}

/* ── Arranque ────────────────────────────────────────────── */
export function initAuditorium() {
  if (!list) return

  createLegend()
  buildGrid()
  render()

  store.on('change', render)
  store.on('discovered', (name) => seats.get(name)?.scrollIntoView({ block: 'nearest' }))

  searchInput?.addEventListener('input', () => {
    query = searchInput.value
    applyFilter()
  })

  initSeatDrag({ list, board })
}