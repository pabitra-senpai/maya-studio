import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Icon } from './Icons'
import { cx } from '../lib/utils'
import type { SelectOption } from '../lib/types'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  searchable?: boolean
}

const MOBILE_QUERY = '(max-width: 639px)'

export function Select({ label, value, onChange, options, searchable = false }: Props) {
  const listId = useId()
  const reduced = useReducedMotion()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const wasOpen = useRef(false)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [anchor, setAnchor] = useState<{ top: number; bottom: number; left: number; width: number } | null>(null)
  const [dropUp, setDropUp] = useState(false)
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches,
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return needle
      ? options.filter((item) => `${item.label} ${item.hint ?? ''}`.toLowerCase().includes(needle))
      : options
  }, [options, query])

  const selected = options.find((item) => item.value === value)

  const measure = useCallback(() => {
    const element = triggerRef.current
    if (!element) return
    const box = element.getBoundingClientRect()
    setAnchor({ top: box.top, bottom: box.bottom, left: box.left, width: box.width })
    setDropUp(window.innerHeight - box.bottom < 300 && box.top > window.innerHeight - box.bottom)
  }, [])

  useLayoutEffect(() => {
    if (!open || isMobile) return
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open, isMobile, measure])

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY)
    const update = () => setIsMobile(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (open) {
      // Don't summon the virtual keyboard over the bottom sheet on phones.
      if (searchable && !isMobile) searchRef.current?.focus()
      else panelRef.current?.focus()
    } else if (wasOpen.current) {
      triggerRef.current?.focus()
      setQuery('')
    }
    wasOpen.current = open
  }, [open, searchable, isMobile])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  useEffect(() => {
    optionRefs.current[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const commit = (option: SelectOption) => {
    onChange(option.value)
    setOpen(false)
  }

  const openMenu = () => {
    setActive(Math.max(0, options.findIndex((item) => item.value === value)))
    setQuery('')
    setOpen(true)
  }

  const onTriggerKeyDown = (event: React.KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault()
      openMenu()
    } else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault()
      setQuery(event.key)
      setActive(0)
      setOpen(true)
    }
  }

  const onListKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(filtered.length - 1, index + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(0, index - 1))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActive(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActive(Math.max(0, filtered.length - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = filtered[active]
      if (option) commit(option)
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      setOpen(false)
    } else if (
      !searchable &&
      event.key.length === 1 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      setQuery((current) => current + event.key)
      setActive(0)
    }
  }

  const panelStyle: React.CSSProperties | undefined =
    isMobile || !anchor
      ? isMobile
        ? { maxHeight: '70svh' }
        : undefined
      : {
          position: 'fixed',
          left: Math.max(8, Math.min(anchor.left, window.innerWidth - Math.max(anchor.width, 280) - 8)),
          width: Math.max(anchor.width, 280),
          maxHeight: Math.min(
            360,
            Math.max(160, (dropUp ? anchor.top : window.innerHeight - anchor.bottom) - 16),
          ),
          top: dropUp ? undefined : anchor.bottom + 8,
          bottom: dropUp ? window.innerHeight - anchor.top + 8 : undefined,
        }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={label}
        className={cx('control flex items-center justify-between gap-2 text-left', open && 'border-accent')}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{selected?.label ?? 'Select…'}</span>
          {selected?.hint && <span className="truncate text-xs text-muted">{selected.hint}</span>}
        </span>
        <motion.span
          className="shrink-0 text-muted"
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: reduced ? 0 : 0.18 }}
        >
          <Icon name="chevron" size={17} />
        </motion.span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <>
                {isMobile && (
                  <motion.div
                    key="backdrop"
                    className="fixed inset-0 z-[110] bg-black/55"
                    aria-hidden="true"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduced ? 0 : 0.16 }}
                    onClick={() => setOpen(false)}
                  />
                )}
                <motion.div
                  key="panel"
                  ref={panelRef}
                  tabIndex={-1}
                  onKeyDown={onListKeyDown}
                  role="presentation"
                  className={cx(
                    'z-[120] flex flex-col overflow-hidden border border-line bg-surface p-2 shadow-panel',
                    isMobile
                      ? 'fixed inset-x-0 bottom-0 max-h-[70vh] rounded-t-[var(--radius)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3'
                      : 'rounded-[var(--radius)]',
                  )}
                  style={panelStyle}
                  initial={reduced ? false : { opacity: 0, scale: 0.97, y: isMobile ? 24 : -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: isMobile ? 16 : -4 }}
                  transition={{ duration: reduced ? 0 : 0.18, ease: 'easeOut' }}
                >
                  {searchable && (
                    <input
                      ref={searchRef}
                      className="control mb-2 shrink-0"
                      type="search"
                      aria-label={`Search ${label.toLowerCase()}`}
                      placeholder={`Search ${label.toLowerCase()}…`}
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value)
                        setActive(0)
                      }}
                    />
                  )}
                  <div
                    role="listbox"
                    id={listId}
                    aria-label={label}
                    aria-activedescendant={filtered.length ? `${listId}-option-${active}` : undefined}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
                  >
                    {filtered.map((option, index) => (
                      <button
                        key={option.value}
                        ref={(node) => {
                          optionRefs.current[index] = node
                        }}
                        id={`${listId}-option-${index}`}
                        type="button"
                        role="option"
                        aria-selected={option.value === value}
                        tabIndex={-1}
                        onClick={() => commit(option)}
                        onMouseEnter={() => setActive(index)}
                        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left"
                        style={{
                          backgroundColor:
                            index === active || option.value === value ? 'var(--accent-soft)' : undefined,
                        }}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-medium">{option.label}</span>
                          {option.hint && <span className="truncate text-xs text-muted">{option.hint}</span>}
                          {option.note && <span className="truncate text-[0.65rem] text-muted">{option.note}</span>}
                        </span>
                        {option.value === value && <Icon name="check" size={17} className="shrink-0 text-accent" />}
                      </button>
                    ))}
                    {filtered.length === 0 && (
                      <p className="px-3 py-4 text-center text-sm text-muted">No matches</p>
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  )
}
