import { pcm16ChunksToWavBlob } from './audio'
import type {
  ApiErrorBody,
  CloneResponse,
  HealthResponse,
  NormalizeResponse,
  TTSRequest,
  VoicesResponse,
} from './types'

/** Trim whitespace, add a scheme, remove trailing slashes. Empty stays empty. */
export function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  return withScheme.replace(/\/+$/, '')
}

export class ApiClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly hint: string,
  ) {
    super(message)
    this.name = 'ApiClientError'
  }
}

export class ApiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey?: string,
  ) {}

  private headers(): HeadersInit {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (this.apiKey) headers['X-API-Key'] = this.apiKey
    return headers
  }

  private async errorFrom(response: Response, fallbackHint: string): Promise<ApiClientError> {
    const text = await response.text()
    try {
      const body = JSON.parse(text) as ApiErrorBody
      if (body?.error?.message) {
        return new ApiClientError(body.error.code, body.error.message, body.error.hint)
      }
    } catch {
      // Non-JSON body (proxy error page); fall through to a safe generic.
    }
    return new ApiClientError(
      'http_error',
      `Request failed (${response.status}).`,
      fallbackHint,
    )
  }

  async health(): Promise<HealthResponse> {
    const response = await fetch(`${this.baseUrl}/health`, { headers: this.headers() })
    // A loading/degraded model answers 503 with usable JSON — do not throw.
    if (!response.ok && response.status !== 503) {
      throw await this.errorFrom(response, 'Check that the notebook is still running.')
    }
    return (await response.json()) as HealthResponse
  }

  async voices(): Promise<VoicesResponse> {
    const response = await fetch(`${this.baseUrl}/voices`, { headers: this.headers() })
    if (!response.ok) throw await this.errorFrom(response, 'Re-run the notebook setup cell.')
    return (await response.json()) as VoicesResponse
  }

  async normalize(text: string, lang: string): Promise<NormalizeResponse> {
    const response = await fetch(`${this.baseUrl}/normalize`, {
      method: 'POST',
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang }),
    })
    if (!response.ok) throw await this.errorFrom(response, 'Upgrade the backend to a full Maya Studio release.')
    return (await response.json()) as NormalizeResponse
  }

  async synthesize(request: TTSRequest): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}/tts`, {
      method: 'POST',
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    if (!response.ok) throw await this.errorFrom(response, 'Try a shorter sentence.')
    return response.blob()
  }

  /** Read PCM chunks as they arrive and assemble a playable WAV at the end. */
  async stream(
    request: TTSRequest,
    onChunk?: (chunk: Uint8Array, receivedBytes: number) => void,
    signal?: AbortSignal,
  ): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}/tts/stream`, {
      method: 'POST',
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    })
    if (!response.ok) throw await this.errorFrom(response, 'Try the non-streaming mode.')
    const rate = Number(response.headers.get('X-Sample-Rate')) || 24000
    const reader = response.body?.getReader()
    if (!reader) throw new ApiClientError('no_stream', 'Streaming is unavailable.', 'Turn off streamed generation.')

    const chunks: Uint8Array[] = []
    let received = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        chunks.push(value)
        received += value.length
        onChunk?.(value, received)
      }
    }
    if (!received) throw new ApiClientError('empty_stream', 'No audio was received.', 'Turn off streamed generation.')
    return pcm16ChunksToWavBlob(chunks, rate)
  }

  async clone(form: FormData): Promise<CloneResponse> {
    const headers = this.headers()
    const response = await fetch(`${this.baseUrl}/clone`, { method: 'POST', headers, body: form })
    if (!response.ok) throw await this.errorFrom(response, 'Record a clean 3–10 second clip.')
    return (await response.json()) as CloneResponse
  }
}
