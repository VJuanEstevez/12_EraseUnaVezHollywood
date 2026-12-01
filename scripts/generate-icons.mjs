import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const data = JSON.parse(readFileSync(path.join(root, 'src/data/game-data.json'), 'utf8'))
const outDir = path.join(root, 'public', 'icons')

const STROKE = 'fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"'
const FILL = 'fill="#ffffff" stroke="none"'

/** Persona estándar: cabeza + hombros. */
const P = (cx = 32, cy = 25, s = 1) =>
  `<circle cx="${cx}" cy="${cy}" r="${(6.5 * s).toFixed(2)}"/><path d="M${(cx - 11 * s).toFixed(2)} ${(cy + 22 * s).toFixed(2)} a${(11 * s).toFixed(2)} ${(11 * s).toFixed(2)} 0 0 1 ${(22 * s).toFixed(2)} 0"/>`

/** Estrella de n puntas. */
const star = (cx, cy, r, inner = 0.45, n = 5) => {
  const pts = []
  for (let i = 0; i < n * 2; i++) {
    const a = (-90 + (i * 180) / n) * (Math.PI / 180)
    const rad = i % 2 === 0 ? r : r * inner
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`)
  }
  return 'M' + pts.join('L') + 'Z'
}

/** Mini cámara. */
const CAM = (x, y, w = 15) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${(w * 0.72).toFixed(1)}" rx="2.5"/><path d="M${x + w} ${y + 3}l4.5-2.5v${(w * 0.72 - 1).toFixed(1)}l-4.5-2.5z"/>`

/** Nota musical (corchea simple). */
const NOTE = (x = 24, y = 46, h = 26) =>
  `<path d="M${x} ${y}V${y - h}l${h * 0.6} ${-h * 0.2}v${h * 0.85}"/><ellipse cx="${x - 6}" cy="${y + 1}" rx="6.5" ry="5"/><ellipse cx="${x + h * 0.6 - 6}" cy="${y + 1 - h * 0.15}" rx="6.5" ry="5"/>`

const glyphs = {
  /* ── base ─────────────────────────────────────────────── */
  persona: P(),
  camara: `<rect x="7" y="21" width="30" height="23" rx="5"/><path d="M37 28l14-6v21l-14-6z"/><circle cx="22" cy="32.5" r="7"/>`,
  guion: `<rect x="15" y="9" width="34" height="46" rx="4"/><path d="M22 21h20M22 29h20M22 37h13"/><path d="M22 45h9"/>`,

  /* ── equipo humano ────────────────────────────────────── */
  actor: `${P()}<path d="${star(48, 14, 7)}" ${FILL}/>`,
  equipo: `${P(22, 27, 0.78)}${CAM(36, 22)}`,
  director: `${P()}<path d="M40 13l14-6v16l-14-6z"/><path d="M55 11c1.6 2.4 1.6 6.6 0 9"/>`,
  guionista: `${P()}<path d="M41 14l8-8 4 4-8 8z"/><path d="M39 20l4-4"/>`,
  productor: `${P()}<rect x="40" y="11" width="16" height="10" rx="2"/><circle cx="48" cy="16" r="2.6"/>`,
  camarografo: `<circle cx="26" cy="26" r="7"/><path d="M16 48a12 12 0 0 1 20 0"/><rect x="35" y="20" width="16" height="13" rx="3"/><path d="M51 24l5-3v11l-5-3z"/>`,
  iluminador: `${P()}<circle cx="48" cy="15" r="6"/><path d="M45.5 21.5h5M46.5 24.5h3"/>`,
  montador: `${P()}<path d="M44 9l7 8M51 9l-7 8"/><circle cx="43" cy="20" r="3"/><circle cx="52" cy="20" r="3"/>`,
  sonidista: `${P()}<path d="M41 18a7 7 0 0 1 14 0"/><rect x="39" y="18" width="4.5" height="8" rx="2.2"/><rect x="52.5" y="18" width="4.5" height="8" rx="2.2"/>`,
  casting: `${P()}<path d="M41 18l4 4 9-10"/>`,
  reparto: `${P(16, 31, 0.66)}${P(32, 24, 0.76)}${P(48, 31, 0.66)}`,
  extra: `${P(38, 29, 0.72)}${P(23, 24, 0.52)}`,
  espectador: `${P()}<path d="M42 24h14l-2 14H44z"/><circle cx="45" cy="21" r="3"/><circle cx="51" cy="20" r="3.4"/><circle cx="48" cy="23.5" r="2.6"/>`,
  critico: `${P()}<circle cx="48" cy="15" r="7.5"/><path d="M53.5 20.5L58 25"/><path d="${star(48, 15, 4.2)}" ${FILL}/>`,
  doble_de_riesgo: `<circle cx="28" cy="17" r="6"/><path d="M28 23l4 9"/><path d="M22 27l13-3"/><path d="M32 32l-9 8M32 32l10 5"/>`,
  pistolero: `${P()}<path d="M41 14h13v4h-5l-2 6h-4l1-6h-3z"/>`,

  /* ── relato ───────────────────────────────────────────── */
  historia: `<path d="M32 20c-4-4-10-5-17-5v29c7 0 13 1 17 5"/><path d="M32 20c4-4 10-5 17-5v29c-7 0-13 1-17 5"/><path d="M32 20v29"/>`,
  escena: `<path d="M6 12h52"/><path d="M11 12v42h12V12"/><path d="M53 12v42H41V12"/><path d="M17 12v42M47 12v42"/>`,
  dialogo: `<path d="M8 14h27a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H20l-7 6v-6H8a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z"/><path d="M44 31h12a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-3v5l-6-5h-3a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4z"/>`,
  personaje: `${P()}<path d="M46 20c-2.6-3.4-7-1-7 2.4 0 3.4 7 6.6 7 6.6s7-3.2 7-6.6c0-3.4-4.4-5.8-7-2.4z"/>`,
  argumento: `<path d="M12 46l12-14 10 8 16-22"/><circle cx="12" cy="46" r="3.5" ${FILL}/><circle cx="24" cy="32" r="3.5" ${FILL}/><circle cx="34" cy="40" r="3.5" ${FILL}/><circle cx="50" cy="18" r="3.5" ${FILL}/>`,
  trama: `<path d="M14 18c18 6 18 22 36 28"/><path d="M50 18c-18 6-18 22-36 28"/>`,
  papel: `<rect x="10" y="17" width="44" height="30" rx="4"/><circle cx="23" cy="29" r="6"/><path d="M17 41c2-4 5-6 9-6s7 2 9 6"/><path d="M38 27h10M38 34h10"/>`,
  secuencia: `<rect x="7" y="22" width="16" height="20" rx="2"/><rect x="24" y="22" width="16" height="20" rx="2"/><rect x="41" y="22" width="16" height="20" rx="2"/>`,
  genero: `<path d="M32 8H16a8 8 0 0 0-8 8v16l24 24 24-24V16a8 8 0 0 0-8-8H32z"/><circle cx="20" cy="20" r="4"/>`,

  /* ── imagen ───────────────────────────────────────────── */
  rodaje: `<rect x="10" y="31" width="44" height="21" rx="3"/><path d="M10 31l4-13h44l-4 13z"/><path d="M22 18l-4 13M34 18l-4 13M46 18l-4 13"/>`,
  fotografia: `<rect x="9" y="15" width="46" height="34" rx="3"/><path d="M13 43l10-12 7 8 6-6 9 10"/><circle cx="43" cy="24" r="3.5"/>`,
  plano: `<rect x="9" y="16" width="46" height="32" rx="3"/><path d="M24.3 16v32M39.6 16v32M9 26.7h46M9 37.3h46"/>`,
  luz: `<circle cx="32" cy="26" r="13"/><path d="M26 38h12M28 44h8"/>`,
  primer_plano: `<circle cx="32" cy="30" r="15"/><path d="M26 27h3M35 27h3"/><path d="M27 35q5 5 10 0"/><path d="M8 14V8h8M56 14V8h-8M8 50v8h8M56 50v8h-8"/>`,
  flash: `<circle cx="32" cy="32" r="7" ${FILL}/><path d="M32 12v8M32 44v8M12 32h8M44 32h8M18 18l6 6M40 40l6 6M46 18l-6 6M24 40l-6 6"/>`,
  sombra: `${P()}<ellipse cx="38" cy="52" rx="15" ry="3.4" fill="#ffffff" opacity="0.5" stroke="none"/>`,
  claroscuro: `<circle cx="32" cy="32" r="18"/><path d="M32 14a18 18 0 0 1 0 36z" ${FILL}/>`,
  retrato: `<rect x="8" y="10" width="48" height="44" rx="4"/><circle cx="32" cy="28" r="7"/><path d="M22 46a10 10 0 0 1 20 0"/>`,
  negativo: `<rect x="8" y="18" width="48" height="28" rx="3"/><path d="M8 25h48M8 39h48"/><path d="M16 18v7M28 18v7M40 18v7M16 39v7M28 39v7M40 39v7"/>`,
  montaje: `<path d="M17 13L44 41"/><path d="M47 13L20 41"/><circle cx="15" cy="47" r="5"/><circle cx="49" cy="47" r="5"/><circle cx="32" cy="27" r="2.5" ${FILL}/>`,
  pelicula: `<circle cx="24" cy="30" r="15"/><circle cx="24" cy="30" r="5"/><path d="M39 30c6 0 8 4 12 6v8c-4-2-6-6-12-6"/>`,
  cinta: `<path d="M10 22c10-6 14 6 22 0s12-6 22 0v20c-10-6-14 6-22 0s-12 6-22 0z"/>`,
  bobina: `<circle cx="32" cy="32" r="19"/><circle cx="32" cy="32" r="6"/><path d="M32 13v13M32 51V38M13 32h13M51 32H38M18.6 18.6l8.9 8.9M45.4 45.4l-8.9-8.9M45.4 18.6l-8.9 8.9M18.6 45.4l8.9-8.9"/>`,
  proyector: `<rect x="8" y="26" width="22" height="18" rx="4"/><circle cx="19" cy="35" r="4.5"/><path d="M34 30l18-8M34 35h18M34 40l18 8"/>`,
  pantalla: `<rect x="7" y="12" width="50" height="32" rx="4"/><path d="M14 38l8-10 6 7 5-5 11 8z"/><path d="M32 44v8M20 54h24"/>`,
  set_de_rodaje: `<path d="M8 50h48"/><circle cx="20" cy="18" r="7"/><path d="M20 25v18M14 50l6-7M26 50l-6-7"/><rect x="34" y="30" width="16" height="11" rx="2.5"/><path d="M50 33l4-2v9l-4-2z"/>`,
  decorado: `<path d="M10 50V18a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v32"/><path d="M10 50h44"/><path d="M28 50V34a4 4 0 0 1 8 0v16"/><rect x="18" y="24" width="8" height="8"/><rect x="38" y="24" width="8" height="8"/>`,
  zoom: `<circle cx="28" cy="28" r="16"/><circle cx="28" cy="28" r="7"/><path d="M40 40l12 12"/>`,
  dolly: `<rect x="14" y="20" width="24" height="14" rx="3"/><path d="M38 24l7-3v12l-7-3z"/><circle cx="21" cy="42" r="4.5"/><circle cx="39" cy="42" r="4.5"/><path d="M21 46.5v3.5M39 46.5v3.5"/><path d="M8 50h48M8 54h48"/>`,
  grua: `<path d="M8 54h24"/><path d="M20 54V28"/><path d="M20 28L48 15"/><path d="M20 36L48 23"/><path d="M48 23v5"/><rect x="41" y="28" width="14" height="10" rx="2"/><circle cx="48" cy="33" r="3"/>`,
  contraluz: `<circle cx="42" cy="24" r="12"/><path d="M42 6v6M42 36v6M24 24h6M54 24h6M30 12l4 4M50 32l4 4M54 12l-4 4M34 36l-4 4"/>${P(22, 34, 0.8)}`,
  plano_general: `<rect x="5" y="16" width="54" height="32" rx="3"/><path d="M5 40h54"/><circle cx="32" cy="30" r="3.5"/><path d="M27 38a5 5 0 0 1 10 0"/>`,

  /* ── música y sonido ──────────────────────────────────── */
  sonido: `<circle cx="20" cy="32" r="6" ${FILL}/><path d="M28 24a11 11 0 0 1 0 16M36 18a20 20 0 0 1 0 28M44 12a29 29 0 0 1 0 40"/>`,
  microfono: `<rect x="25" y="9" width="14" height="24" rx="7"/><path d="M18 30a14 14 0 0 0 28 0"/><path d="M32 44v7M25 51h14"/>`,
  sonido_directo: `<rect x="14" y="22" width="20" height="12" rx="6"/><path d="M24 34v6"/><path d="M18 40h12"/><path d="M42 20a12 12 0 0 1 0 16M48 15a19 19 0 0 1 0 26"/>`,
  musica: NOTE(25, 45, 26),
  banda_sonora: `<rect x="8" y="16" width="48" height="32" rx="4"/><path d="M16 26v12M23 21v22M30 27v10M37 19v26M44 24v16M49 29v6"/>`,
  cancion: `<path d="M24 46V20l15-4v22"/><ellipse cx="18" cy="47" rx="6" ry="4.6"/><ellipse cx="33" cy="42" rx="6" ry="4.6"/><path d="M48 12c-1.8-2.4-5.4-.9-5.4 1.6 0 2.4 5.4 4.9 5.4 4.9s5.4-2.5 5.4-4.9c0-2.5-3.6-4-5.4-1.6z"/>`,
  baile: `<circle cx="28" cy="13" r="6"/><path d="M28 19l4 12"/><path d="M20 25l16-6"/><path d="M33 20l8-6"/><path d="M32 31l-6 10 8 7M32 31l9 4"/>`,
  coreografia: `<path d="M10 52h44"/><ellipse cx="22" cy="42" rx="6" ry="8"/><ellipse cx="42" cy="30" rx="6" ry="8"/><circle cx="18" cy="32" r="2" ${FILL}/><circle cx="23" cy="30" r="2" ${FILL}/><circle cx="28" cy="32" r="2" ${FILL}/><circle cx="38" cy="19" r="2" ${FILL}/><circle cx="43" cy="17" r="2" ${FILL}/><circle cx="48" cy="19" r="2" ${FILL}/>`,
  doblaje: `<path d="M8 14h27a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H20l-7 6v-6H8a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z"/><path d="M46 24a6 6 0 0 1 0 8M51 20a12 12 0 0 1 0 16"/>`,

  /* ── industria ────────────────────────────────────────── */
  sala_de_cine: `<rect x="14" y="9" width="36" height="16" rx="2"/><path d="M17 51v-6a7 7 0 0 1 14 0v6"/><path d="M33 51v-6a7 7 0 0 1 14 0v6"/>`,
  butaca: `<rect x="17" y="12" width="30" height="24" rx="8"/><path d="M21 36h22v8a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4z"/><path d="M11 34a5 5 0 0 1 10 0v14H11z"/><path d="M43 34a5 5 0 0 1 10 0v14H43z"/>`,
  taquilla: `<path d="M8 20h48v6a4 4 0 0 0 0 12v6H8v-6a4 4 0 0 0 0-12z"/><path d="M17 27h16M17 34h10"/><path d="M42 27v10"/>`,
  estrella: `<path d="${star(32, 32, 19)}" ${FILL}/>`,
  oscar: `<path d="M22 14h20v10a10 10 0 0 1-20 0z"/><path d="M42 17h5a5 5 0 0 1-5 7"/><path d="M22 17h-5a5 5 0 0 0 5 7"/><path d="M32 34v8"/><path d="M22 48h20l-2-6H24z"/>`,
  alfombra_roja: `<path d="M10 52h44l-9-28H19z"/><path d="${star(32, 40, 4)}" ${FILL}/><path d="${star(27, 32, 3)}" ${FILL}/><path d="${star(37, 32, 3)}" ${FILL}/>`,
  premiere: `<circle cx="32" cy="11" r="5"/><path d="M26 15L14 50h36L38 15z"/><path d="${star(32, 32, 6)}" ${FILL}/>`,
  hollywood: `<path d="M10 54h44"/><path d="M26 54c1-16 4-26 9-34"/><path d="M35 20c-7-3-15-1-20 5 6-2 12-2 17 1"/><path d="M35 20c3-7 10-11 18-10-5 3-9 7-11 13"/><path d="M35 20c-2-7-8-12-16-12 5 3 8 8 9 14"/><path d="${star(12, 12, 6)}" ${FILL}/>`,
  paseo_de_la_fama: `<path d="M8 26h48M8 44h48"/><path d="M32 8v48"/><path d="${star(20, 35, 7)}" ${FILL}/>`,
  cine: `<rect x="10" y="28" width="34" height="20" rx="4"/><circle cx="20" cy="18" r="8"/><circle cx="38" cy="18" r="8"/><path d="M44 34l10-5v14l-10-5z"/>`,
  productora: `<rect x="14" y="24" width="36" height="28" rx="3"/><path d="M22 32h6M22 42h6M36 32h6M36 42h6"/><path d="${star(32, 14, 8)}" ${FILL}/>`,
  estudio: `<rect x="7" y="12" width="50" height="40" rx="3"/><path d="M7 40h50"/><path d="M20 40V26a12 12 0 0 1 24 0v14"/>`,
  distribuidora: `<rect x="6" y="24" width="30" height="18" rx="3"/><path d="M36 30h10l8 8v4H36z"/><circle cx="17" cy="46" r="5"/><circle cx="44" cy="46" r="5"/><circle cx="20" cy="33" r="6"/><circle cx="20" cy="33" r="2"/>`,
  blockbuster: `<rect x="6" y="24" width="36" height="26" rx="3"/><path d="${star(44, 22, 13)}" ${FILL}/>`,
  franquicia: `<rect x="8" y="22" width="26" height="20" rx="10"/><rect x="30" y="22" width="26" height="20" rx="10"/>`,
  saga: `<rect x="12" y="42" width="40" height="8" rx="2"/><rect x="15" y="32" width="34" height="8" rx="2"/><rect x="12" y="22" width="40" height="8" rx="2"/><rect x="17" y="12" width="30" height="8" rx="2"/>`,
  trailer: `<rect x="6" y="14" width="52" height="34" rx="4"/><path d="M27 24l13 7-13 7z"/><path d="M14 54h36"/>`,
  leyenda: `<path d="M20 50c-8-8-8-24 0-32"/><path d="M44 50c8-8 8-24 0-32"/><path d="${star(32, 28, 11)}" ${FILL}/>`,

  /* ── géneros ──────────────────────────────────────────── */
  musical: `<path d="M10 34a22 22 0 0 1 44 0"/><path d="M10 34v16h44V34"/><path d="M30 44V24"/><ellipse cx="26" cy="45" rx="5" ry="3.6"/><path d="M30 24c6 2 9 6 9 12"/>`,
  drama: `<path d="M14 18a18 14 0 0 1 36 0v14a18 16 0 0 1-36 0z"/><path d="M22 30q4-4 8 0"/><path d="M34 30q4-4 8 0"/><path d="M24 44q8-6 16 0"/>`,
  comedia: `<path d="M14 18a18 14 0 0 1 36 0v14a18 16 0 0 1-36 0z"/><path d="M22 30q4-4 8 0"/><path d="M34 30q4-4 8 0"/><path d="M24 40q8 6 16 0"/>`,
  terror: `<path d="M16 48V28a16 16 0 0 1 32 0v20l-6-5-5 5-5-5-5 5-5-5z"/><circle cx="26" cy="28" r="3.5" ${FILL}/><circle cx="38" cy="28" r="3.5" ${FILL}/><ellipse cx="32" cy="37.5" rx="4" ry="5" ${FILL}/>`,
  ciencia_ficcion: `<ellipse cx="32" cy="34" rx="22" ry="8"/><path d="M22 31a10 9 0 0 1 20 0"/><path d="M20 44l-3 7M32 46v7M44 44l3 7"/><path d="${star(52, 14, 5)}" ${FILL}/>`,
  accion: `<path d="M36 6L16 34h11l-5 24 22-30H29z"/><path d="M4 18h10M2 30h10M4 42h10"/>`,
  romance: `<path d="M32 50s-18-11-18-24a10 10 0 0 1 18-5 10 10 0 0 1 18 5c0 13-18 24-18 24z"/>`,
  western: `<ellipse cx="32" cy="40" rx="22" ry="7"/><path d="M22 40c0-14 2-22 10-22s10 8 10 22"/><path d="M22 36c4 2 16 2 20 0"/>`,
  noir: `<circle cx="32" cy="32" r="19"/><path d="M15 24h34M13 32h38M15 40h34"/>`,
  documental: `<rect x="8" y="16" width="48" height="32" rx="4"/><path d="M16 32c5-7 10-10 16-10s11 3 16 10c-5 7-10 10-16 10s-11-3-16-10z"/><circle cx="32" cy="32" r="5"/>`,
  animacion: `<rect x="8" y="14" width="36" height="36" rx="3"/><circle cx="26" cy="26" r="5"/><path d="M20 38a6 6 0 0 1 12 0"/><path d="M44 46l10-10 4 4-10 10z"/>`,
  risa: `<circle cx="32" cy="32" r="19"/><path d="M22 27q4-4 8 0"/><path d="M34 27q4-4 8 0"/><path d="M22 38a10 10 0 0 0 20 0z"/>`,

  /* ── fantasía ─────────────────────────────────────────── */
  magia: `<path d="${star(32, 30, 18, 0.3, 4)}" ${FILL}/><path d="${star(14, 48, 7, 0.3, 4)}" ${FILL}/><path d="${star(50, 14, 7, 0.3, 4)}" ${FILL}/>`,
  superheroe: `<circle cx="32" cy="18" r="7"/><path d="M25 27h14l6 23H19z"/><path d="M25 27c-8 4-12 12-13 23M39 27c8 4 12 12 13 23"/><path d="${star(32, 37, 5)}" ${FILL}/>`,
  varita: `<path d="M18 50L42 22"/><path d="${star(47, 16, 8)}" ${FILL}/><path d="${star(16, 20, 5, 0.3, 4)}" ${FILL}/>`,
  bruja: `<path d="M32 6l14 40H18z"/><path d="M14 46h36"/><path d="M26 32h12"/>`,
  fantasia: `<path d="M10 52V20h8v8h8v-8h12v8h8v-8h8v32z"/><path d="M28 52v-8a4 4 0 0 1 8 0v8"/><path d="M32 20V10l7 3-7 3"/>`,
  monstruo: `<rect x="14" y="18" width="36" height="30" rx="6"/><path d="M20 12l4 6M30 10l3 8M40 12l-3 6"/><path d="M22 30h6M36 30h6"/><path d="M22 40h20M28 37v6M36 37v6"/><path d="M8 32h6M50 32h6"/>`,
  vampiro: `<circle cx="32" cy="30" r="17"/><circle cx="26" cy="27" r="2.5" ${FILL}/><circle cx="38" cy="27" r="2.5" ${FILL}/><path d="M24 36h16"/><path d="M28 36l2 6M36 36l-2 6"/>`,
  dinosaurio: `<ellipse cx="36" cy="40" rx="13" ry="8"/><path d="M25 36C18 30 14 22 15 12"/><circle cx="15" cy="10" r="4"/><path d="M47 38c5-2 8-5 10-10"/><path d="M28 47v6M36 48v6M44 47v6"/>`,
  alien: `<path d="M32 8c10 0 17 7 17 17 0 12-9 21-17 27-8-6-17-15-17-27 0-10 7-17 17-17z"/><path d="M21 27c3-5 8-5 10 1-2 5-7 5-10-1z" ${FILL}/><path d="M43 27c-3-5-8-5-10 1 2 5 7 5 10-1z" ${FILL}/><path d="M28 40h8"/>`,

  /* ── efectos ──────────────────────────────────────────── */
  efectos_especiales: `<path d="${star(32, 32, 21, 0.42, 8)}" ${FILL}/><path d="${star(11, 13, 6, 0.4, 5)}" ${FILL}/><path d="${star(53, 51, 6, 0.4, 5)}" ${FILL}/>`,
  cgi: `<path d="M32 8l18 10.5v23L32 52 14 41.5V18.5z"/><path d="M32 30V52M32 30L14 18.5M32 30L50 18.5"/>`,
  explosion: `<path d="${star(32, 32, 21, 0.5, 10)}" ${FILL}/><path d="M8 52h48"/><circle cx="9" cy="14" r="3.2" ${FILL}/><circle cx="55" cy="16" r="2.6" ${FILL}/><circle cx="53" cy="50" r="2.4" ${FILL}/>`,
  persecucion: `<path d="M8 44v-6l7-2 5-8h16l6 8 8 2v6z"/><circle cx="19" cy="45" r="5"/><circle cx="41" cy="45" r="5"/><path d="M4 24h10M2 30h8"/>`,
}

const missing = data.elements.filter((el) => !glyphs[el.id]).map((el) => el.id)
const extra = Object.keys(glyphs).filter((id) => !data.elements.some((el) => el.id === id))
if (missing.length || extra.length) {
  if (missing.length) console.error('Faltan glifos:', missing.join(', '))
  if (extra.length) console.error('Glifos sin elemento:', extra.join(', '))
  process.exit(1)
}

mkdirSync(outDir, { recursive: true })
for (const file of readdirSync(outDir)) {
  if (file.endsWith('.svg')) unlinkSync(path.join(outDir, file))
}

for (const el of data.elements) {
  const color = data.categories[el.category].color
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">\n` +
    `  <rect width="64" height="64" rx="14" fill="${color}"/>\n` +
    `  <g ${STROKE}>${glyphs[el.id]}</g>\n` +
    `</svg>\n`
  writeFileSync(path.join(outDir, `${el.id}.svg`), svg)
}

console.log(`Generados ${data.elements.length} iconos SVG en public/icons/`)
