/**
 * Descarga desde Unsplash las fotos que faltan y las deja en AVIF 300×450.
 *
 * Unsplash no sirve su API sin clave desde Node (bloquea por TLS), así que se
 * usa `curl` como cliente. Cada ficha tiene su consulta en QUERIES; se elige la
 * primera foto vertical que no sea de `plus.unsplash.com` (contenido de pago).
 *
 * Uso:
 *   node scripts/fetch-images.mjs                 # todas las que faltan
 *   node scripts/fetch-images.mjs "Parásitos"     # solo esa
 *   node scripts/fetch-images.mjs --dry           # solo muestra el plan
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const run = promisify(execFile)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const imagesDir = path.join(root, 'src/public/images')
const tmpDir = path.join(root, 'node_modules/.cache/ewh-images')

/* ── Consultas de Unsplash por ficha (inglés funciona mejor) ─────────── */
const QUERIES = {
  Persona: 'portrait person',
  Cámara: 'vintage camera',
  Guion: 'screenplay script',
  Director: 'film director',
  Actor: 'theater actor',
  Actriz: 'actress portrait',
  Público: 'cinema audience',
  Película: 'film reel',
  Taquilla: 'movie ticket',
  Blockbuster: 'cinema marquee',
  Fama: 'spotlight stage',
  'Estrella de Cine': 'hollywood star',
  Personaje: 'theatre mask',
  'Primer Plano': 'close up face',
  'Pareja de Hollywood': 'elegant couple',
  'Festival de Cine': 'film festival',
  'Alfombra Roja': 'red carpet',
  Óscar: 'gold trophy',
  Paparazzi: 'paparazzi photographers',
  '2001: Una odisea en el espacio': 'outer space',
  'El resplandor': 'snowy hotel',
  'Sydney Lumet': 'director chair film set',
  Parásitos: 'seoul stairs',
  'Don Vito Corleone': 'mobster suit',
  'Michael Corleone': 'man in dark suit',
  'Jake LaMotta': 'boxing gloves',
  'Tony Montana': 'cigar smoke',
  'Ellen Ripley': 'space station corridor',
  'Han Solo': 'spaceship cockpit',
  'Darth Vader': 'dark mask',
  'James Bond': 'black tuxedo',
  'Hannibal Lecter': 'elegant dark dinner',
  'Capitán Miller': 'soldier in war',
  'Rose DeWitt Bukater': 'ocean ship railing',
  'Jack Dawson': 'steamship deck',
  'Rick Blaine': 'piano nightclub',
  'El vagabundo': 'bowler hat cane',
  'Dorothy Gale': 'red shoes',
  'Norman Bates': 'old motel',
  Gollum: 'dark cave',
  Gandalf: 'wizard staff',
  'Marion Ravenwood': 'desert night',
  Maximus: 'roman colosseum',
  'Tyler Durden': 'fighting fists',
  Neo: 'digital code rain',
  'Jack Sparrow': 'pirate ship',
  'Tony Stark': 'robot armour',
  'Walter White': 'desert road',
  Palomitas: 'popcorn',
  Entrada: 'cinema ticket stub',
  'Gafas 3D': '3d glasses',
  Proyector: 'film projector',
  Aplauso: 'clapping hands',
  'Cine Inmersivo': 'planetarium',
  'Visión Doble': 'double exposure portrait',
  Western: 'cowboy hat',
  'Cine Clásico': 'vintage cinema',
  'Ciencia Ficción': 'nebula galaxy',
  Thriller: 'foggy street night',
  Comedia: 'laughing smile',
  Terror: 'dark forest fog',
  Drama: 'rain on window',
  Romance: 'couple at sunset',
  Aventura: 'mountain expedition',
  'Cine Noir': 'window blinds shadow',
  'Cine Negro': 'film noir detective',
  Musical: 'theatre stage lights',
  Bélico: 'war ruins',
  'Fantasía': 'castle in mist',
}

/* ── Utilidades ─────────────────────────────────────────────────────── */

const folderByCategory = {
  base: 'base',
  crew: 'crew',
  industry: 'industry',
  concept: 'concept',
  award: 'award',
  director: 'directors',
  actor: 'actors',
  actress: 'actresses',
  film: 'films',
  character: 'characters',
  fun: 'fun',
  genre: 'genres',
}

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

/** Petición GET con curl; devuelve el cuerpo como texto. */
async function curlText(url) {
  const { stdout } = await run('curl', ['-sS', '-L', '--max-time', '30', url])
  return stdout
}

/** Descarga un binario a disco. */
async function curlFile(url, destination) {
  await run('curl', ['-sS', '-L', '--max-time', '60', '-o', destination, url])
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Primera foto vertical de pago libre de la respuesta de Unsplash. */
function pickPhoto(payload) {
  const data = JSON.parse(payload)
  const results = Array.isArray(data?.results) ? data.results : []
  const free = results.find((photo) => !photo.urls?.raw?.includes('plus.unsplash.com'))
  return free?.urls?.raw ?? null
}

/** Foto en JPG recortada a 600×900 (2× del tamaño final). */
function cropUrl(raw) {
  const base = raw.split('?')[0]
  return `${base}?w=600&h=900&fit=crop&crop=entropy&q=85&fm=jpg`
}

/** Conversión a AVIF 300×450 con el mismo tamaño que el resto del juego. */
async function encode(source, destination) {
  const cropped = `${source}.crop.jpg`
  await run('magick', [
    source, '-auto-orient',
    '-resize', '300x450^',
    '-gravity', 'center',
    '-extent', '300x450',
    '-strip', cropped,
  ])
  await run('avifenc', ['--min', '30', '--max', '40', cropped, destination])
  rmSync(cropped, { force: true })
}

/** Elementos del JSON que todavía no tienen archivo en disco. */
function missingElements(filter) {
  const elements = JSON.parse(readFileSync(path.join(root, 'src/data/elements.json'), 'utf8'))
  return elements.filter((element) => {
    const folder = folderByCategory[element.category]
    if (!folder) return false
    if (filter && element.name !== filter) return false
    return !existsSync(path.join(imagesDir, folder, `${slug(element.name)}.avif`))
  })
}

/* ── Programa principal ─────────────────────────────────────────────── */

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry')
  const filter = args.find((arg) => !arg.startsWith('--'))

  const pending = missingElements(filter)
  if (!pending.length) {
    console.log(filter ? `✗ sin resultados para «${filter}»` : '✓ no falta ninguna imagen')
    return
  }

  console.log(`pendientes: ${pending.length}`)
  if (dryRun) {
    for (const element of pending) {
      const query = QUERIES[element.name]
      console.log(`  ${element.category.padEnd(9)} ${element.name} → ${query ? `«${query}»` : 'SIN CONSULTA'}`)
    }
    return
  }

  mkdirSync(tmpDir, { recursive: true })
  const done = []
  const failed = []

  for (const [index, element] of pending.entries()) {
    const query = QUERIES[element.name]
    const folder = folderByCategory[element.category]
    const destination = path.join(imagesDir, folder, `${slug(element.name)}.avif`)
    const tag = `[${index + 1}/${pending.length}] ${element.name}`

    if (!query) {
      failed.push(`${element.name} (sin consulta)`)
      console.log(`${tag} ✗ sin consulta`)
      continue
    }

    try {
      const payload = await curlText(
        `https://unsplash.com/napi/search/photos?query=${encodeURIComponent(query)}&per_page=12&orientation=portrait`,
      )
      const raw = pickPhoto(payload)
      if (!raw) throw new Error('sin resultados')

      const download = path.join(tmpDir, `${slug(element.name)}.jpg`)
      await curlFile(cropUrl(raw), download)

      mkdirSync(path.dirname(destination), { recursive: true })
      await encode(download, destination)
      rmSync(download, { force: true })

      done.push(element.name)
      console.log(`${tag} ✓ «${query}»`)
    } catch (error) {
      failed.push(`${element.name} (${error.message})`)
      console.log(`${tag} ✗ ${error.message}`)
    }

    /* Pausa corta para no martillear la API. */
    await sleep(350)
  }

  console.log(`\ndescargadas: ${done.length} · fallidas: ${failed.length}`)
  if (failed.length) {
    console.log('repetir con:')
    for (const name of failed) console.log(`  node scripts/fetch-images.mjs "${name.split(' (')[0]}"`)
  }
  if (done.length) {
    writeFileSync(
      path.join(root, 'node_modules/.cache/ewh-images/last-run.json'),
      `${JSON.stringify({ date: new Date().toISOString(), downloaded: done, failed }, null, 2)}\n`,
    )
  }
}

main()
