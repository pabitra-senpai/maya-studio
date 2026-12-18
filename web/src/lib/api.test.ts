import { describe, expect, it } from 'vitest'
import { ApiClientError, normalizeBaseUrl } from './api'

describe('normalizeBaseUrl', () => {
  it('adds https and removes trailing slashes', () => {
    expect(normalizeBaseUrl('  abcd.trycloudflare.com/// ')).toBe('https://abcd.trycloudflare.com')
  })

  it('preserves an explicit http scheme', () => {
    expect(normalizeBaseUrl('http://localhost:8000/')).toBe('http://localhost:8000')
  })

  it('keeps empty input empty', () => {
    expect(normalizeBaseUrl('   ')).toBe('')
  })
})

describe('ApiClientError', () => {
  it('carries a code and a next step', () => {
    const error = new ApiClientError('unsupported_language', 'Bad language', 'Use bn or hi.')
    expect(error.code).toBe('unsupported_language')
    expect(error.hint).toBe('Use bn or hi.')
    expect(error.message).toBe('Bad language')
  })
})
