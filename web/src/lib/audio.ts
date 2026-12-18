/** Browser-side audio utilities: WAV encoding, peak extraction, data URLs. */

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i))
}

export function pcm16ChunksToWavBlob(chunks: Uint8Array[], sampleRate: number): Blob {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const buffer = new ArrayBuffer(44 + total)
  const view = new DataView(buffer)
  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + total, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, total, true)
  let offset = 44
  for (const chunk of chunks) {
    new Uint8Array(buffer, offset, chunk.length).set(chunk)
    offset += chunk.length
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

export function floatToWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const bytes = new Uint8Array(samples.length * 2)
  const view = new DataView(bytes.buffer)
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
  }
  return pcm16ChunksToWavBlob([bytes], sampleRate)
}

async function decode(buffer: Blob): Promise<AudioBuffer> {
  const context = new AudioContext()
  try {
    const raw = await buffer.arrayBuffer()
    return await context.decodeAudioData(raw.slice(0))
  } finally {
    void context.close()
  }
}

/** Convert an uploaded/recorded blob to 16-bit WAV, since the API reads WAV. */
export async function toWav(blob: Blob): Promise<{ blob: Blob; duration: number }> {
  const decoded = await decode(blob)
  const length = decoded.length
  const mono = new Float32Array(length)
  for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
    const data = decoded.getChannelData(channel)
    for (let i = 0; i < length; i += 1) mono[i] += data[i] / decoded.numberOfChannels
  }
  return { blob: floatToWavBlob(mono, decoded.sampleRate), duration: decoded.duration }
}

/** Deterministic decorative peaks when decoding is unavailable. */
export function fallbackPeaks(seed: string, count: number): number[] {
  const source = seed || 'maya'
  return Array.from({ length: count }, (_, index) => {
    const value = Math.abs(Math.sin((source.charCodeAt(index % source.length) + 1) * (index + 3)))
    return 0.18 + value * 0.72
  })
}

export async function computePeaks(blob: Blob, count = 56, seed = ''): Promise<number[]> {
  try {
    const decoded = await decode(blob)
    const data = decoded.getChannelData(0)
    const bucket = Math.max(1, Math.floor(data.length / count))
    const peaks: number[] = []
    for (let i = 0; i < count; i += 1) {
      let max = 0
      const start = i * bucket
      for (let j = start; j < Math.min(start + bucket, data.length); j += 1) {
        max = Math.max(max, Math.abs(data[j]))
      }
      peaks.push(max)
    }
    const ceiling = Math.max(...peaks, 0.001)
    return peaks.map((value) => 0.12 + (value / ceiling) * 0.88)
  } catch {
    return fallbackPeaks(seed || 'maya', count)
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read audio'))
    reader.readAsDataURL(blob)
  })
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(dataUrl)
  if (!match) return null
  try {
    const binary = atob(match[2])
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes], { type: match[1] })
  } catch {
    return null
  }
}
