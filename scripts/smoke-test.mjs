/**
 * Prueba de humo end-to-end.
 *
 * Arranca Chrome en modo headless con depuración remota, abre el juego y:
 *   0. comprueba la pantalla inicial (logo, cómo jugar, «¡A rodar!») y la cierra
 *   1. comprueba que el panel HTML (fuera del canvas) carga los 3 elementos base
 *   2. arrastra "Persona" desde el panel hasta la pantalla de cine
 *   3. arrastra "Guion" sobre "Persona" → Actor (descubrimiento + toast)
 *   4. combina Cámara + Guion (sin receta) → toast de fallo
 *   5. pulsa una ficha del panel → el elemento se coloca en una posición aleatoria
 *   6. recarga y comprueba la persistencia en localStorage
 *   7. guarda capturas
 *
 * Uso: node scripts/smoke-test.mjs   (necesita `vite` sirviendo en el 5173)
 */
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { request } from 'node:http'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import os from 'node:os'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const gameUrl = 'http://localhost:5173/12_EraseUnaVezHollywood/'
const port = 9333
const profile = path.join(os.tmpdir(), 'ewh-smoke-profile')
rmSync(profile, { recursive: true, force: true })
mkdirSync(profile, { recursive: true })

const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless',
  '--disable-gpu',
  '--hide-scrollbars',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--window-size=1440,1100',
  gameUrl,
], { stdio: 'ignore' })

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/* ── Cliente CDP sobre WebSocket (sin dependencias) ─────── */

function getJson(pathName) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: pathName }, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        try {
          resolve(JSON.parse(body))
        } catch (error) {
          reject(error)
        }
      })
    })
    req.on('error', reject)
    req.end()
  })
}

/** Abre la conexión WebSocket al endpoint de depuración. */
function openSocket(pathName) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: pathName, headers: {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Key': randomBytes(16).toString('base64'),
      'Sec-WebSocket-Version': 13,
    } })
    req.on('upgrade', (res, socket, head) => {
      if (res.headers['sec-websocket-accept'] === undefined) {
        socket.destroy()
        return reject(new Error('handshake rechazada'))
      }
      resolve({ socket, head })
    })
    req.on('error', reject)
    req.end()
  })
}

async function wsEndpoint() {
  for (let i = 0; i < 60; i += 1) {
    const targets = await getJson('/json/list')
    const page = targets.find((target) => target.type === 'page' && target.url.includes('12_EraseUnaVezHollywood'))
    if (page) return page.webSocketDebuggerUrl
    await sleep(500)
  }
  throw new Error('No se encontró la página del juego')
}

function encodeFrame(payload) {
  const data = Buffer.from(payload, 'utf8')
  const mask = Buffer.from([0x1f, 0x2c, 0x3d, 0x4e])
  let header
  if (data.length < 126) {
    header = Buffer.from([0x81, 0x80 | data.length])
  } else if (data.length < 65536) {
    header = Buffer.alloc(4)
    header[0] = 0x81
    header[1] = 0x80 | 126
    header.writeUInt16BE(data.length, 2)
  } else {
    header = Buffer.alloc(10)
    header[0] = 0x81
    header[1] = 0x80 | 127
    header.writeBigUInt64BE(BigInt(data.length), 2)
  }
  const masked = Buffer.alloc(data.length)
  for (let i = 0; i < data.length; i += 1) masked[i] = data[i] ^ mask[i % 4]
  return Buffer.concat([header, mask, masked])
}

/** Convierte un stream WebSocket en un cliente CDP mínimo. */
async function openClient(url) {
  const pathName = '/' + url.replace('ws://', '').split('/').slice(1).join('/')
  const { socket: stream, head } = await openSocket(pathName)
  const pending = new Map()
  let buffer = head && head.length > 0 ? head : Buffer.alloc(0)
  let id = 0

  const dispatch = (text) => {
    const message = JSON.parse(text)
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message)
      pending.delete(message.id)
    }
  }

  const parse = () => {
    while (buffer.length >= 2) {
      const opcode = buffer[0] & 0x0f
      const isMasked = (buffer[1] & 0x80) !== 0
      let length = buffer[1] & 0x7f
      let offset = 2
      if (length === 126) {
        if (buffer.length < 4) return
        length = buffer.readUInt16BE(2)
        offset = 4
      } else if (length === 127) {
        if (buffer.length < 10) return
        length = Number(buffer.readBigUInt64BE(2))
        offset = 10
      }
      const maskLength = isMasked ? 4 : 0
      if (buffer.length < offset + maskLength + length) return
      let payload = buffer.subarray(offset + maskLength, offset + maskLength + length)
      if (isMasked) {
        const mask = buffer.subarray(offset, offset + 4)
        const unmasked = Buffer.alloc(length)
        for (let i = 0; i < length; i += 1) unmasked[i] = payload[i] ^ mask[i % 4]
        payload = unmasked
      }
      buffer = buffer.subarray(offset + maskLength + length)

      if (opcode === 0x1 || opcode === 0x2) dispatch(payload.toString('utf8'))
      else if (opcode === 0x9) stream.write(Buffer.from([0x8a, 0x80 | payload.length, 0, 0, 0, 0]))
      else if (opcode === 0x8) stream.end()
    }
  }

  stream.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk])
    parse()
  })

  return {
    send(method, params = {}) {
      const messageId = (id += 1)
      return new Promise((resolveCall) => {
        pending.set(messageId, resolveCall)
        stream.write(encodeFrame(JSON.stringify({ id: messageId, method, params })))
      })
    },
    evaluate(expression) {
      return this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }).then((response) => {
        if (response.result?.exceptionDetails) throw new Error(JSON.stringify(response.result.exceptionDetails))
        return response.result?.result?.value
      })
    },
    close() {
      stream.end()
    },
  }
}

/* ── Secuencia de la prueba ─────────────────────────────── */

let failures = 0
const check = (label, condition, detail = '') => {
  console.log(`${condition ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!condition) failures += 1
}

async function main() {
  console.log('· esperando Chrome…')
  const endpoint = await wsEndpoint()
  console.log('· endpoint:', endpoint)
  const client = await openClient(endpoint)
  console.log('· websocket conectado')
  await client.send('Runtime.enable')
  await client.send('Page.enable')

  const waitFor = async (expression, label, timeout = 45000) => {
    const startedAt = Date.now()
    for (;;) {
      const value = await client.evaluate(expression)
      if (value) return value
      if (Date.now() - startedAt > timeout) throw new Error(`timeout esperando: ${label} (último valor: ${JSON.stringify(value)})`)
      await sleep(500)
    }
  }

  await waitFor(
    `document.querySelectorAll('canvas').length === 1
      && window.__ewhBoard
      && document.querySelectorAll('#elements-list .seat:not([disabled])').length >= 3`,
    'juego listo',
  )
  console.log('· juego listo')

  const boot = await client.evaluate(`(() => {
    const panel = document.querySelector('.auditorium')
    const board = document.querySelector('#board')
    return {
      canvas: document.querySelectorAll('canvas').length,
      panel: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
      panelOutsideCanvas: Boolean(panel && board) && !board.contains(panel),
      tokens: window.__ewhBoard.tokens.length,
      stats: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
      live: document.querySelector('#live-region').textContent,
    }
  })()`)
  check('canvas de Phaser presente', boot.canvas === 1)
  check('panel de elementos fuera del canvas', boot.panelOutsideCanvas)
  check('panel con los 3 elementos base', boot.panel === 3, `fue ${boot.panel}`)
  check('pantalla vacía al inicio', boot.tokens === 0, `fue ${boot.tokens}`)
  check('progreso inicial: 3 butacas activas', boot.stats === 3, `fue ${boot.stats}`)

  // 0) Pantalla inicial: aparece en cada carga y se cierra con «¡A rodar!».
  const welcome = await client.evaluate(`(() => {
    const dialog = document.querySelector('#welcome-dialog')
    return {
      open: Boolean(dialog?.open),
      logo: Boolean(dialog?.querySelector('.nav-drawer__logo')),
      steps: dialog?.querySelectorAll('.welcome-steps li').length ?? 0,
      start: Boolean(document.querySelector('#welcome-start')),
    }
  })()`)
  check('pantalla inicial abierta al cargar', welcome.open)
  check('pantalla inicial con logo, cómo jugar y botón', welcome.logo && welcome.steps > 0 && welcome.start)
  await client.evaluate(`document.querySelector('#welcome-start')?.click()`)
  await sleep(200)
  check('pantalla inicial cerrada al empezar',
    await client.evaluate(`!document.querySelector('#welcome-dialog').open`))

  // Utilidad: coordenadas de escena → coordenadas de página.
  await client.evaluate(`document.querySelector('canvas').scrollIntoView({ block: 'center' })`)
  await sleep(300)
  const rect = await client.evaluate(`(() => {
    const r = document.querySelector('canvas').getBoundingClientRect()
    return { left: r.left, top: r.top }
  })()`)
  const toPage = (p) => ({ x: rect.left + p.x, y: rect.top + p.y })

  const scenePoint = async (expression) => {
    const point = await client.evaluate(expression)
    if (!point) throw new Error(`punto de escena no encontrado: ${expression}`)
    return toPage(point)
  }

  const drag = async (from, to) => {
    const move = (x, y, buttons) =>
      client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons })
    await move(from.x, from.y, 0)
    await client.send('Input.dispatchMouseEvent', {
      type: 'mousePressed', x: from.x, y: from.y, button: 'left', buttons: 1, clickCount: 1,
    })
    for (let i = 1; i <= 6; i += 1) {
      await move(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6, 1)
    }
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: to.x, y: to.y, button: 'left', buttons: 0, clickCount: 1,
    })
  }

  /** Pulsación simple (sin mover): dispara el clic de colocación aleatoria. */
  const clickAt = async (point) => {
    await client.send('Input.dispatchMouseEvent', {
      type: 'mousePressed', x: point.x, y: point.y, button: 'left', buttons: 1, clickCount: 1,
    })
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: point.x, y: point.y, button: 'left', buttons: 0, clickCount: 1,
    })
  }

  const panelPoint = async (name) => {
    const point = await client.evaluate(`(() => {
      const chip = [...document.querySelectorAll('#elements-list .seat:not([disabled])')]
        .find((el) => el.dataset.element === ${JSON.stringify(name)})
      if (!chip) return null
      const rect = chip.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    })()`)
    if (!point) throw new Error(`ficha del panel no encontrada: ${name}`)
    return point
  }

  const dropCenter = () =>
    scenePoint(`(() => { const a = window.__ewhBoard.dropArea(); return { x: a.x + a.w / 2, y: a.y + a.h / 2 } })()`)

  const dropLeft = () =>
    scenePoint(`(() => { const a = window.__ewhBoard.dropArea(); return { x: a.x + 60, y: a.y + a.h / 2 } })()`)

  const tokenPoint = (name) =>
    scenePoint(`(() => { const t = window.__ewhBoard.tokens.find((t) => t.getData('name') === ${JSON.stringify(name)}); return t ? { x: t.x, y: t.y } : null })()`)

  const toastTitle = () =>
    client.evaluate(`(window.__ewhBoard.toast ? window.__ewhBoard.toast.getData('title').text : null)`)

  // 1) Arrastre: Persona (panel HTML) → pantalla de cine.
  await drag(await panelPoint('Persona'), await dropCenter())
  await sleep(700)
  const afterPersona = await client.evaluate(`(() => ({
    tokens: window.__ewhBoard.tokens.length,
    stats: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
    ghost: document.querySelectorAll('.seat-ghost').length,
  }))()`)
  check('soltar una ficha en la pantalla la convierte en token', afterPersona.tokens === 1, `fue ${afterPersona.tokens}`)
  check('el fantasma del arrastre se retira al soltar', afterPersona.ghost === 0, `fue ${afterPersona.ghost}`)

  // 2) Guion sobre Persona → Actor.
  await drag(await panelPoint('Guion'), await tokenPoint('Persona'))
  await sleep(800)
  const afterActor = await client.evaluate(`(() => ({
    panel: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
    tokens: window.__ewhBoard.tokens.map((t) => t.getData('name')),
    stats: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
    live: document.querySelector('#live-region').textContent,
    saved: localStorage.getItem('ewh-progress-v3'),
  }))()`)
  const actorToast = await toastTitle()
  check('combinación exitosa descubre Actor', afterActor.panel === 4 && afterActor.stats === 4, `panel ${afterActor.panel}, stats ${afterActor.stats}`)
  check('las dos fichas consumidas dejan el resultado', JSON.stringify(afterActor.tokens) === '["Actor"]', JSON.stringify(afterActor.tokens))
  check('toast de descubrimiento', /Nuevo elemento/i.test(actorToast ?? ''), actorToast ?? 'sin toast')
  check('anuncio en la región viva', /Actor/.test(afterActor.live), afterActor.live)
  check('progreso guardado en localStorage', (afterActor.saved ?? '').includes('Actor'))

  // 3) Fallo: Cámara + Guion no tiene receta.
  await drag(await panelPoint('Cámara'), await dropLeft())
  await sleep(500)
  await drag(await panelPoint('Guion'), await tokenPoint('Cámara'))
  await sleep(700)
  const afterFail = await client.evaluate(`(() => ({
    stats: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
    live: document.querySelector('#live-region').textContent,
    tokens: window.__ewhBoard.tokens.length,
  }))()`)
  const failToast = await toastTitle()
  check('toast de fallo sin receta', /No hay receta/i.test(failToast ?? ''), failToast ?? 'sin toast')
  check('progreso intacto tras el fallo', afterFail.stats === 4, `fue ${afterFail.stats}`)
  check('las fichas fallidas no desaparecen', afterFail.tokens === 3, `fue ${afterFail.tokens}`)

  // 4) Colocación por clic: la alternativa accesible al arrastre.
  await clickAt(await panelPoint('Guion'))
  await sleep(600)
  const afterClick = await client.evaluate(`(() => ({
    tokens: window.__ewhBoard.tokens.length,
    live: document.querySelector('#live-region').textContent,
  }))()`)
  check('pulsar una ficha la coloca en la pantalla', afterClick.tokens === 4, `fue ${afterClick.tokens}`)
  check('anuncio de colocación en la región viva', /colocado/i.test(afterClick.live), afterClick.live)

  // 5) Persistencia tras recargar.
  await client.send('Page.reload')
  await waitFor(
    `window.__ewhBoard
      && document.querySelectorAll('#elements-list .seat:not([disabled])').length === 4
      && document.querySelectorAll('#elements-list .seat:not([disabled])').length === 4`,
    'progreso tras recargar',
    45000,
  )
  const afterReload = await client.evaluate(`(() => ({
    panel: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
    stats: document.querySelectorAll('#elements-list .seat:not([disabled])').length,
    tokens: window.__ewhBoard.tokens.length,
  }))()`)
  check('progreso persistido tras recargar', afterReload.panel === 4 && afterReload.stats === 4, `stats ${afterReload.stats}`)
  check('pantalla vacía tras recargar', afterReload.tokens === 0, `fue ${afterReload.tokens}`)

  // 6) Captura final.
  await sleep(1500)
  const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
  const file = path.join(os.tmpdir(), 'ewh-smoke.png')
  writeFileSync(file, Buffer.from(shot.result.data, 'base64'))
  console.log(`Captura: ${file}`)

  client.close()
  console.log(failures === 0 ? '\nTODO CORRECTO ✓' : `\n${failures} comprobaciones fallidas`)
  process.exitCode = failures === 0 ? 0 : 1
}

main()
  .catch((error) => {
    console.error('Error:', error.message)
    process.exitCode = 1
  })
  .finally(() => {
    chrome.kill()
  })

// Red de seguridad por si el WebSocket queda colgado.
setTimeout(() => {
  console.error('TIMEOUT: la prueba no terminó en 150 s')
  chrome.kill()
  process.exit(1)
}, 150000).unref?.()
