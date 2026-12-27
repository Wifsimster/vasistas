// Pilote le jeu installé par le port de débogage de WebView2 : node tools/essai.mjs essai
import { writeFileSync } from "node:fs"

const folder = process.argv[2]
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

let page
let seen = "port fermé"
for (let i = 0; !page; i++) {
  if (i > 90) throw new Error(`le jeu ne s'ouvre pas : ${seen}`)
  const list = await fetch("http://127.0.0.1:9222/json").then((r) => r.json(), () => [])
  if (list.length) seen = list.map((p) => `${p.type} ${p.url}`).join(", ")
  page = list.find((p) => p.type === "page" && p.url.includes("tauri.localhost"))
  if (!page) await sleep(1000)
}
const socket = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((done) => socket.addEventListener("open", done))
const waiting = new Map()
const errors = []
/** Erreurs écrites par le jeu : la vraie cause, quand l'écran n'affiche qu'un conseil. */
const said = []
let last = 0
socket.addEventListener("message", ({ data }) => {
  const m = JSON.parse(data)
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && m.params.entry.source === "security") errors.push(m.params.entry.text)
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error")
    said.push(m.params.args.map((a) => a.description ?? a.value).join(" "))
  waiting.get(m.id)?.(m)
  waiting.delete(m.id)
})
const call = (method, params = {}) =>
  new Promise((done) => {
    waiting.set(++last, done)
    socket.send(JSON.stringify({ id: last, method, params }))
  })
const run = async (expression) => {
  const { result } = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? expression)
  return result.result.value
}
const until = async (expression, seconds, what) => {
  const end = Date.now() + seconds * 1000
  while (!(await run(expression))) {
    if (Date.now() > end) throw new Error(`${what} : ${await run("document.querySelector('#title .tracking').textContent")}\n${said.join("\n")}`)
    await sleep(500)
  }
}
await call("Runtime.enable")
await call("Log.enable")
await until("!!document.querySelector('#worlds button')", 90, "le jeu ne démarre pas")

// Rendu logiciel ici : la qualité légère laisse du temps au reste.
await run("window.before = 1; localStorage.setItem('vasistas', JSON.stringify({ quality: 0.45 })); location.reload()")
await until("!window.before && !!document.querySelector('#worlds button')", 90, "le jeu ne redémarre pas")

const worlds = await run("[...document.querySelectorAll('#worlds button')].map((b) => b.dataset.world)")
if (worlds.length !== 4) throw new Error(`mondes : ${worlds}`)
await run("document.querySelector('#play').click()")
for (const world of worlds) {
  await run(`document.querySelector('[data-world=${world}]').click()`)
  await until("document.body.classList.contains('playing')", 60, world)
  await run("(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame) })()")
  const { result } = await call("Page.captureScreenshot", { format: "png" })
  const image = Buffer.from(result.data, "base64")
  writeFileSync(`${folder}/${world}.png`, image)
  if (image.length < 200_000) throw new Error(`l'image de « ${world} » est presque vide (${image.length} octets)`)
  await run("document.querySelector('#pause .leave').click()")
}
await run("document.querySelector('#title .track').click()")
await until("document.querySelector('#title .track').textContent.startsWith('Arrêter')", 90, "la webcam ne démarre pas")
if (errors.length) throw new Error(errors.join("\n"))
console.log("Quatre mondes joués, webcam et suivi démarrés.")
process.exit()
