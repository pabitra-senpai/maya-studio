import { describe, expect, it } from 'vitest'
import { fallbackPeaks, pcm16ChunksToWavBlob } from './audio'

describe('pcm16ChunksToWavBlob', () => {
  it('writes a canonical 44-byte WAV header plus PCM data', async () => {
    const blob = pcm16ChunksToWavBlob([new Uint8Array([1, 2, 3, 4])], 24000)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe('WAVE')
    expect(bytes.length).toBe(48)
    expect(new DataView(bytes.buffer).getUint32(24, true)).toBe(24000)
    expect(blob.type).toBe('audio/wav')
  })
})

describe('fallbackPeaks', () => {
  it('is deterministic and normalised', () => {
    const first = fallbackPeaks('hello', 16)
    expect(first).toEqual(fallbackPeaks('hello', 16))
    expect(first).toHaveLength(16)
    expect(first.every((value) => value >= 0.18 && value <= 0.9)).toBe(true)
  })
})
