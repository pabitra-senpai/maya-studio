export interface Voice {
  name: string
  profile: string
  langs?: string[]
}

export interface SelectOption {
  value: string
  label: string
  hint?: string
  note?: string
}

export interface LanguageInfo {
  code: string
  name: string
}

export interface HealthResponse {
  status: string
  model_loaded: boolean
  device: string
  mode: 'mock' | 'live'
  model: string
  sample_rate: number
  version: string
  max_seats?: number
  formats?: string[]
  capabilities?: string[]
  detail?: string
}

export interface NormalizeResponse {
  text: string
  lang: string
  normalized: string
}

export interface VoicesResponse {
  voices: Voice[]
  languages: LanguageInfo[]
  sample_rate: number
  clone_supported: boolean
}

export interface CloneResponse {
  voice: string
  lang: string
  duration: number
  registered: boolean
  mock: boolean
}

export interface TTSRequest {
  text: string
  lang: string
  voice: string
  normalize: boolean
  seed?: number
  temperature?: number
  top_k?: number
  top_p?: number
  repetition_penalty?: number
  max_frames?: number
}

export interface HistoryEntry {
  id: string
  text: string
  lang: string
  voice: string
  createdAt: number
  audio?: string
  seconds?: number
}

export type ConnectionState = 'offline' | 'checking' | 'degraded' | 'ready'
export type Theme = 'dark' | 'light'

export interface ApiErrorBody {
  error: { code: string; message: string; hint: string }
}

export interface PlaybackResult {
  blob: Blob
  peaks: number[]
  mock: boolean
  lang: string
  voice: string
  text: string
}
