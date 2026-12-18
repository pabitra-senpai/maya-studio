/* Low-latency playback: schedule each incoming s16le PCM chunk on an AudioContext. */

export class StreamPlayer {
  private readonly context: AudioContext
  private readonly gain: GainNode
  private sources: AudioBufferSourceNode[] = []
  private nextTime = 0
  private rate = 1
  private stopped = false

  onState?: (playing: boolean) => void
  onEnded?: () => void

  constructor(sampleRate = 24000) {
    this.context = new AudioContext({ sampleRate })
    this.gain = this.context.createGain()
    this.gain.connect(this.context.destination)
  }

  pushChunk(pcm: Uint8Array): void {
    if (this.stopped) return
    const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength)
    const samples = new Float32Array(Math.floor(pcm.byteLength / 2))
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = view.getInt16(i * 2, true) / 32768
    }
    if (!samples.length) return
    const buffer = this.context.createBuffer(1, samples.length, this.context.sampleRate)
    buffer.copyToChannel(samples, 0)

    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = this.rate
    source.connect(this.gain)
    const start = Math.max(this.context.currentTime + 0.06, this.nextTime)
    source.start(start)
    this.nextTime = start + buffer.duration / this.rate
    source.onended = () => {
      this.sources = this.sources.filter((item) => item !== source)
      if (!this.sources.length && !this.stopped) {
        this.onState?.(false)
        this.onEnded?.()
      }
    }
    this.sources.push(source)
    this.onState?.(true)
  }

  pause(): void {
    if (this.stopped) return
    void this.context.suspend()
    this.onState?.(false)
  }

  resume(): void {
    if (this.stopped) return
    void this.context.resume()
    if (this.sources.length) this.onState?.(true)
  }

  setRate(rate: number): void {
    this.rate = rate
    for (const source of this.sources) source.playbackRate.value = rate
  }

  stop(): void {
    this.stopped = true
    for (const source of this.sources) {
      try {
        source.stop()
      } catch {
        // Already ended.
      }
    }
    this.sources = []
    this.onState?.(false)
    void this.context.close()
  }
}
