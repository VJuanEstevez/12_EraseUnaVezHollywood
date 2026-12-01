import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = path.join(root, 'src/data')
const read = (name) => JSON.parse(readFileSync(path.join(dataDir, name), 'utf8'))

const game = read('game.json')
const categories = read('categories.json')
const elements = read('elements.json')
const combination = read('combinations.json')
const catalog = read('catalog.json')

const data = { game, categories, elements, combination, catalog }

const errors = []
const byName = new Map()

for (const el of data.elements) {
  if (byName.has(el.name)) errors.push(`elemento duplicado: ${el.name}`)
  byName.set(el.name, el)
  for (const key of ['name', 'description', 'category']) {
    if (typeof el[key] !== 'string' || !el[key].trim()) errors.push(`${el.name}: falta "${key}"`)
  }
  if (!data.categories[el.category]) errors.push(`${el.name}: categoría desconocida "${el.category}"`)
}

const pairSeen = new Map()
const produced = new Set()
const reachable = new Set(data.elements.filter((e) => e.category === 'base').map((e) => e.name))

data.combination.forEach((c, i) => {
  const n = i + 1
  if (!Array.isArray(c.results) || c.results.length === 0) {
    errors.push(`#${n}: "results" debe ser un array no vacío`)
    return
  }
  if (!byName.has(c.a)) errors.push(`#${n}: ingrediente inexistente "${c.a}"`)
  if (!byName.has(c.b)) errors.push(`#${n}: ingrediente inexistente "${c.b}"`)

  c.results.forEach((r) => {
    if (!byName.has(r)) errors.push(`#${n}: resultado inexistente "${r}"`)
    if (byName.get(r)?.category === 'base') errors.push(`#${n}: el resultado no puede ser base (${r})`)
    produced.add(r)
  })

  const pair = [c.a, c.b].sort().join(' + ')
  if (pairSeen.has(pair)) errors.push(`#${n}: par repetido "${pair}" (también en #${pairSeen.get(pair)})`)
  else pairSeen.set(pair, n)

  if (!reachable.has(c.a) || !reachable.has(c.b)) {
    errors.push(`#${n}: ingrediente no alcanzable antes de esta receta (${c.a}, ${c.b})`)
  }
  for (const r of c.results) reachable.add(r)
})

for (const el of data.elements) {
  if (el.category !== 'base' && !produced.has(el.name)) errors.push(`elemento sin receta: ${el.name}`)
  if (!reachable.has(el.name)) errors.push(`elemento inalcanzable: ${el.name}`)
}

for (const [group, names] of Object.entries(data.catalog ?? {})) {
  for (const name of names) {
    if (!byName.has(name)) errors.push(`catálogo ${group}: "${name}" no existe`)
  }
}

const resultCount = data.combination.reduce((total, c) => total + c.results.length, 0)
const baseCount = data.elements.filter((e) => e.category === 'base').length
console.log(`elementos: ${data.elements.length} (base ${baseCount})`)
console.log(`combinaciones: ${data.combination.length} · resultados: ${resultCount}`)
console.log(`parejas únicas: ${pairSeen.size} · alcance: ${reachable.size}/${data.elements.length}`)

if (errors.length) {
  console.error('\nERRORES:')
  for (const error of errors) console.error(' - ' + error)
  process.exit(1)
}
console.log('\nJSON válido ✓')