import {
  Color,
  FogExp2,
  type Mesh,
  type Object3D,
  PerspectiveCamera,
  Scene,
  type Texture,
  Vector3,
} from "three"
import { Sound } from "./game/audio"
import { Input } from "./game/input"
import { Player } from "./game/player"
import { Treasures } from "./game/treasures"
import { HeadTracker } from "./parallax/tracker"
import { lookThroughWindow, physicalSize } from "./parallax/window"
import { Renderer } from "./render"
import { save, settings } from "./settings"
import {
  $,
  bindSettings,
  listCameras,
  navigate,
  onClick,
  openPanel,
  setText,
  show,
  showControls,
  showWorlds,
} from "./ui"
import { lookForUpdate } from "./updates"
import { Lantern } from "./world/lantern"
import { halo } from "./world/sprites"
import type { World, WorldInfo } from "./world/world"
import { WORLDS } from "./worlds"

const TOTAL = 12

const renderer = new Renderer($<HTMLCanvasElement>("#view"))
const scene = new Scene()
const fog = new FogExp2(new Color(), 0)
scene.fog = fog
const glowMap = halo()
const lantern = new Lantern(glowMap)
const camera = new PerspectiveCamera()

let info: WorldInfo = WORLDS.find((w) => w.id === settings.world) ?? WORLDS[0]
let world: World = info.create()
let treasures = new Treasures(world, glowMap)
const player = new Player(world.space)
player.glass.add(camera)
scene.add(lantern.object, player.glass)

const input = new Input()
const sound = new Sound()
const tracker = new HeadTracker()

let started = false
let elapsed = 0
let party = 0
let flash = 0
let messageUntil = 0

function enterWorld() {
  fog.color.set(world.fog.color)
  fog.density = world.fog.density
  scene.add(world.object, treasures.object)
  player.enter(world.space)
  sound.tune(info.music)
  party = 0
  setText("#title .lead", info.goal)
  showWorlds(WORLDS, info.id, load)
}

/** Rend au PC la mémoire graphique du monde quitté. */
function dispose(root: Object3D) {
  scene.remove(root)
  root.traverse((o) => {
    const { geometry, material } = o as Partial<Mesh>
    geometry?.dispose()
    for (const m of [material ?? []].flat()) {
      for (const value of Object.values(m))
        if ((value as Texture | null)?.isTexture && value !== glowMap) value.dispose()
      m.dispose()
    }
  })
}

function load(id: string) {
  if (id === info.id) return
  dispose(world.object)
  dispose(treasures.object)
  world.release?.()
  info = WORLDS.find((w) => w.id === id) ?? WORLDS[0]
  world = info.create()
  treasures = new Treasures(world, glowMap)
  settings.world = info.id
  save()
  enterWorld()
}

function say(text: string, seconds = 4) {
  setText("#message", text)
  messageUntil = performance.now() / 1000 + seconds
}

// --- Suivi de la tête -----------------------------------------------------------------------

let trackingError = ""
let starting = false

async function startTracking() {
  starting = true
  trackingError = ""
  tracker.fov = settings.fov
  try {
    await tracker.start(settings.camera || undefined)
    settings.tracking = true
    await listCameras()
  } catch (error) {
    const name = error instanceof DOMException ? error.name : ""
    trackingError =
      name === "NotFoundError"
        ? "Aucune webcam trouvée. Branche-la, puis réessaie."
        : name === "NotAllowedError"
          ? "Webcam refusée. Autorise-la dans Paramètres Windows > Confidentialité > Caméra, puis réessaie."
          : name === "NotReadableError"
            ? "Webcam déjà utilisée par une autre application. Ferme-la, puis réessaie."
            : "Le suivi de la tête n'a pas démarré. Réessaie."
    console.error(error)
  }
  starting = false
  save()
}

function toggleTracking() {
  if (tracker.running) {
    tracker.stop()
    settings.tracking = false
    save()
  } else startTracking()
}

function recenter() {
  const now = performance.now() / 1000
  if (now - tracker.seenAt > 0.5) return false
  const { x, y } = tracker.eyeAt(now)
  settings.center = { x, y }
  save()
  return true
}

const mouse = { x: 0, y: 0 }
window.addEventListener("pointermove", (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1
  mouse.y = 1 - (e.clientY / innerHeight) * 2
})

const eye = new Vector3(0, 0, 1)
let lean = 0

/** Position de l'œil devant l'écran, en mètres. Sans webcam, la souris penche la tête. */
function moveEye(now: number, dt: number, screen: { width: number; height: number }) {
  const seen = tracker.running && now - tracker.seenAt < 1
  // Passage progressif quand le visage apparaît ou disparaît, pour ne jamais sauter.
  lean += ((seen ? 1 : 0) - lean) * (1 - Math.exp(-dt * 5))
  const rest = Math.min(Math.max(screen.width * 1.15, 0.45), 2.6)
  const sway = tracker.running ? 0 : 0.42
  const target = new Vector3(mouse.x * screen.width * sway, mouse.y * screen.height * sway, rest)
  if (tracker.seenAt > 0) {
    const head = tracker.eyeAt(now)
    target.lerp(
      new Vector3(
        (head.x - settings.center.x) * settings.strength,
        (head.y - settings.center.y) * settings.strength,
        head.z,
      ),
      lean,
    )
  }
  target.x = Math.min(Math.max(target.x, -screen.width * 2.5), screen.width * 2.5)
  target.y = Math.min(Math.max(target.y, -screen.height * 2), screen.height * 2)
  target.z = Math.min(Math.max(target.z, screen.width * 0.35), 8)
  // Le suivi est déjà filtré : ici, juste de quoi fondre ses images dans celles de l'écran.
  eye.lerp(target, 1 - Math.exp(-dt * (seen ? 45 : 7)))
}

// --- Menus ----------------------------------------------------------------------------------

function play() {
  sound.start(settings.volume)
  if (!started) {
    started = true
    say(
      `Appuie sur ${input.usesGamepad ? "X" : "F"} si tu es perdu. Penche-toi pour voir derrière les obstacles.`,
      6,
    )
  }
  show()
}

function restart() {
  treasures.reset()
  player.reset()
  elapsed = 0
  setText("#count b", "0")
  play()
}

/** Retour à l'accueil, pour changer de monde. */
function leave() {
  treasures.reset()
  player.reset()
  elapsed = 0
  started = false
  setText("#count b", "0")
  show("title")
}

onClick("#play", play)
onClick("#resume", play)
onClick("#restart", restart)
onClick("#leave", leave)
onClick(".track", toggleTracking)
onClick(".settings-open", () => {
  listCameras()
  show("settings")
})
const leaveSettings = () => show(started ? "pause" : "title")
onClick("#back", leaveSettings)
onClick("#recenter", () => {
  setText("#recenter", recenter() ? "C'est noté" : "Visage non trouvé")
  setTimeout(() => setText("#recenter", "Je suis au centre"), 1500)
})
$("#camera").addEventListener("change", (e) => {
  settings.camera = (e.target as HTMLSelectElement).value
  save()
  if (tracker.running) startTracking()
})
bindSettings(() => {
  tracker.fov = settings.fov
  sound.volume(settings.volume)
})

function goBack() {
  if (openPanel() === "settings") leaveSettings()
  else if (openPanel() === "pause") play()
  else if (!openPanel()) show("pause")
}
window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") goBack()
  if (e.code === "F11") {
    e.preventDefault()
    toggleFullscreen()
  }
  // En jeu, Espace et les flèches pilotent la lanterne et rien d'autre.
  if (!openPanel() && /^(Arrow|Space)/.test(e.code)) e.preventDefault()
})

async function toggleFullscreen() {
  if ("__TAURI_INTERNALS__" in window) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window")
    const app = getCurrentWindow()
    await app.setFullscreen(!(await app.isFullscreen()))
  } else if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}

if ("__TAURI_INTERNALS__" in window) {
  for (const button of document.querySelectorAll<HTMLElement>(".quit")) button.hidden = false
  onClick(".quit", async () => (await import("@tauri-apps/api/window")).getCurrentWindow().close())
}

lookForUpdate((version, install) => {
  const button = $<HTMLButtonElement>("#update")
  button.textContent = `Installer la version ${version} et redémarrer`
  button.hidden = false
  button.addEventListener("click", async () => {
    button.disabled = true
    button.textContent = "Installation…"
    try {
      await install()
    } catch (error) {
      console.error(error)
      button.disabled = false
      button.textContent = "Échec. Réessayer l'installation"
    }
  })
})

function showTracking(now: number) {
  const seen = now - tracker.seenAt < 1
  setText(
    ".track",
    starting
      ? "Démarrage de la webcam…"
      : tracker.running
        ? "Arrêter la webcam"
        : "Suivre ma tête (webcam)",
  )
  for (const button of document.querySelectorAll<HTMLButtonElement>(".track"))
    if (button.disabled !== starting) button.disabled = starting
  for (const p of document.querySelectorAll(".tracking"))
    p.classList.toggle("error", !!trackingError)
  const cm = Math.round(tracker.eyeAt(now).z * 100)
  setText(
    ".tracking",
    trackingError ||
      (!tracker.running
        ? "Sans webcam, la souris penche la vue. L'image de la webcam ne quitte jamais ce PC."
        : seen
          ? `Visage suivi, à ${cm} cm de l'écran.`
          : "Je cherche ton visage…"),
  )
  setText(
    "#distance",
    tracker.running && seen
      ? `Tu es mesuré à ${cm} cm. Si c'est faux, change l'angle jusqu'à la bonne distance.`
      : "Lance le suivi de la tête pour vérifier la distance mesurée.",
  )
}

// --- Boucle ---------------------------------------------------------------------------------

let last = performance.now() / 1000
let slow = 0

/** Baisse la définition si le PC peine, plutôt que de saccader. */
function adapt(frame: number) {
  slow = frame > 1 / 45 ? slow + frame : Math.max(0, slow - frame * 2)
  if (slow < 2 || renderer.quality <= 0.5) return
  slow = 0
  renderer.quality = Math.max(0.5, renderer.quality * 0.82)
  renderer.resize()
}

function frame() {
  const now = performance.now() / 1000
  const raw = now - last
  last = now
  const dt = Math.min(raw, 0.05)
  if (raw < 0.25) adapt(raw)

  input.poll()
  showControls(input.usesGamepad)
  const panel = openPanel()
  if (panel) {
    navigate(input, now)
    showTracking(now)
    if (input.hit("b") || (input.hit("menu") && panel !== "title")) goBack()
  } else {
    if (input.hit("menu")) goBack()
    player.steer(input, dt)
    elapsed += treasures.found.size < TOTAL ? dt : 0
    if (input.hit("y"))
      say(recenter() ? "Vue recentrée sur ta tête." : "Je ne vois pas ton visage.", 2)
    if (input.hit("x")) {
      const target = treasures.point(player.position)
      sound.pulse()
      if (target) say(`${target.spot.hint} (${Math.round(target.distance)} m)`)
    }
  }
  // Accueil : le monde défile doucement derrière le titre.
  if (!started) player.yaw = Math.sin(now * 0.12) * 0.16

  const { innerWidth, innerHeight } = window
  const screen = physicalSize(settings.diagonal, window.screen, {
    width: innerWidth,
    height: innerHeight,
  })
  const height = (player.zoom * innerHeight) / innerWidth
  player.follow(dt, height)
  moveEye(now, dt, screen)
  if (essai.freeEye) eye.set(...essai.freeEye)
  // Mètres réels devant l'écran → mètres du monde.
  const scale = player.zoom / screen.width
  lookThroughWindow(camera, eye.clone().multiplyScalar(scale), player.zoom, height, 420)
  camera.updateMatrixWorld()

  const caught = treasures.update(now, dt, player.position)
  if (caught !== undefined) {
    const count = treasures.found.size
    setText("#count b", String(count))
    flash = 1
    if (count === TOTAL) {
      sound.finale()
      input.rumble(1, 1, 900)
      const minutes = Math.floor(elapsed / 60)
      say(`${info.words.done} Tu as mis ${minutes} min ${Math.floor(elapsed % 60)} s.`, 12)
    } else {
      sound.collect(count)
      input.rumble(0.5, 0.9, 260)
      say(count === TOTAL - 1 ? info.words.last : info.words.found, 3)
    }
  }
  if (messageUntil && now > messageUntil) {
    setText("#message", "")
    messageUntil = 0
  }
  flash = Math.max(0, flash - dt * 2.2)
  party += ((treasures.found.size === TOTAL ? 1 : 0) - party) * Math.min(dt * 0.4, 1)

  const speed = player.velocity.length()
  lantern.object.position.copy(player.position)
  lantern.object.rotation.y = player.yaw
  lantern.update(now, input.move[0], input.move[1], player.boost)
  world.update({
    time: now,
    dt,
    found: treasures.found.size,
    party,
    player: player.position,
    glass: player.glass.position,
    pixels: (renderer.height * camera.position.z) / height,
  })
  sound.update(speed, treasures.found.size)
  world.prepare?.(renderer.webgl, scene, camera)
  renderer.render(scene, camera, flash)
}

window.addEventListener("resize", () => renderer.resize())
enterWorld()
listCameras()
show("title")
if (settings.tracking) startTracking()
renderer.webgl.setAnimationLoop(frame)

// Pour les essais automatiques : `?essai` donne la main sur la partie.
const essai = {
  get treasures() {
    return treasures
  },
  load,
  /** Avance d'un coup les animations d'éclairage. */
  settle() {
    world.update({
      time: 1,
      dt: 60,
      found: treasures.found.size,
      party,
      player: player.position,
      glass: player.glass.position,
      pixels: 1,
    })
    setText("#count b", String(treasures.found.size))
  },
  player,
  tracker,
  eye,
  renderer,
  camera,
  settings,
  /** Œil imposé, en mètres devant l'écran. */
  freeEye: null as [number, number, number] | null,
  warp(pos: [number, number, number], yaw: number, pitch: number, zoom: number) {
    player.warp(pos, yaw, pitch, zoom)
  },
}
if (location.search === "?essai") Object.assign(window, { essai })
