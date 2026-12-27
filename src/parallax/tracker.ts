import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision"
import { OneEuro } from "./filter"
import {
  type Crop,
  cropAround,
  EYE_LANDMARKS,
  type Eye,
  eyeFromFace,
  modelDepth,
  searchCrops,
} from "./pose"

const INPUT = 384

/** Suit les yeux à la webcam. Les images restent en mémoire, sur ce PC. */
export class HeadTracker {
  readonly video = document.createElement("video")
  fov = 70
  /** Instant (s) où un visage a été vu pour la dernière fois. */
  seenAt = -Infinity
  private canvas = new OffscreenCanvas(INPUT, INPUT)
  private context = this.canvas.getContext("2d", {
    alpha: false,
  }) as OffscreenCanvasRenderingContext2D
  private filters = { x: new OneEuro(), y: new OneEuro(), z: new OneEuro(0.6, 4) }
  private landmarker?: FaceLandmarker
  private crop?: Crop
  private search = 0
  private misses = 0
  private generation = 0

  constructor() {
    this.video.muted = true
    this.video.playsInline = true
  }

  get running() {
    return this.video.srcObject !== null
  }

  async start(deviceId?: string) {
    this.stop()
    const generation = this.generation
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 60 },
        ...(deviceId ? { deviceId: { ideal: deviceId } } : {}),
      },
    })
    try {
      this.landmarker ??= await createLandmarker()
    } catch (error) {
      for (const track of stream.getTracks()) track.stop()
      throw error
    }
    if (generation !== this.generation) {
      for (const track of stream.getTracks()) track.stop()
      return
    }
    // Webcam débranchée : on repasse sans suivi au lieu de rester figé.
    stream.getVideoTracks()[0].addEventListener("ended", () => {
      if (generation === this.generation) this.stop()
    })
    this.video.srcObject = stream
    await this.video.play()
    this.next(generation)
  }

  stop() {
    this.generation++
    const stream = this.video.srcObject as MediaStream | null
    for (const track of stream?.getTracks() ?? []) track.stop()
    this.video.srcObject = null
    this.crop = undefined
    this.seenAt = -Infinity
  }

  eyeAt(time: number): Eye {
    return { x: this.filters.x.at(time), y: this.filters.y.at(time), z: this.filters.z.at(time) }
  }

  private next(generation: number) {
    this.video.requestVideoFrameCallback(() => {
      if (generation !== this.generation) return
      this.detect()
      this.next(generation)
    })
  }

  private detect() {
    const frame = { width: this.video.videoWidth, height: this.video.videoHeight }
    if (!this.landmarker || !frame.width) return
    const time = performance.now() / 1000
    const crops = searchCrops(frame)
    const crop = this.crop ?? crops[this.search++ % crops.length]
    this.context.fillRect(0, 0, INPUT, INPUT)
    this.context.drawImage(this.video, crop.x, crop.y, crop.size, crop.size, 0, 0, INPUT, INPUT)
    const result = this.landmarker.detect(this.canvas)
    const face = result.faceLandmarks[0]
    const matrix = result.facialTransformationMatrixes[0]
    if (!face || !matrix) {
      if (++this.misses > 3) this.crop = undefined
      return
    }
    this.misses = 0
    this.search = 0
    const points = face.map((p) => ({ x: crop.x + p.x * crop.size, y: crop.y + p.y * crop.size }))
    const eyes = { x: 0, y: 0 }
    for (const i of EYE_LANDMARKS) {
      eyes.x += points[i].x / EYE_LANDMARKS.length
      eyes.y += points[i].y / EYE_LANDMARKS.length
    }
    const eye = eyeFromFace(eyes, modelDepth(matrix.data), crop, frame, this.fov)
    this.filters.x.push(eye.x, time)
    this.filters.y.push(eye.y, time)
    this.filters.z.push(eye.z, time)
    this.crop = cropAround(points, frame)
    this.seenAt = time
  }
}

async function createLandmarker() {
  const files = await FilesetResolver.forVisionTasks("/wasm")
  const create = (delegate: "GPU" | "CPU") =>
    FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate },
      // Images indépendantes : la zone analysée bouge, et le lissage de MediaPipe ajoute du retard.
      runningMode: "IMAGE",
      numFaces: 1,
      outputFacialTransformationMatrixes: true,
    })
  return create("GPU").catch(() => create("CPU"))
}
