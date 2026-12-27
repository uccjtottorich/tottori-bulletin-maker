import type { PreviewMode } from '../types/bulletin'

export const UI_STORAGE_PREFIX = 'tottori-bulletin-ui:'

export const UI_CUSTOM_DEFAULTS_KEY = `${UI_STORAGE_PREFIX}custom-defaults:v1`
export const UI_P1_ADJUST_DEFAULTS_KEY = `${UI_STORAGE_PREFIX}p1-adjust-defaults:v1`
export const UI_PREVIEW_MODE_KEY = `${UI_STORAGE_PREFIX}preview-mode:v1`
export const UI_PREVIEW_ZOOM_KEY = `${UI_STORAGE_PREFIX}preview-zoom:v1`
export const UI_SHARED_PC_MODE_KEY = `${UI_STORAGE_PREFIX}shared-pc-mode:v1`
export const UI_EDITOR_VIEW_MODE_KEY = `${UI_STORAGE_PREFIX}editor-view-mode:v1`
export const UI_EDITOR_THEME_KEY = `${UI_STORAGE_PREFIX}editor-theme:v1`

// Legacy UI-only keys (contain no personal data; auto-migrated and cleaned up)
export const LEGACY_CUSTOM_DEFAULTS_KEY = 'tottori_bulletin_custom_defaults'
export const LEGACY_PREVIEW_MODE_KEY = 'church-bulletin-maker:previewMode:v1'

export type EditorViewMode = 'focus' | 'all'
export type EditorTheme = 'default' | 'sumire' | 'tigers'

const ALLOWED_PREVIEW_MODES = new Set<PreviewMode>([
  'single',
  'sequential',
  'imposition',
])

const ALLOWED_ZOOM_VALUES = [0.6, 0.75, 0.9, 1, 1.1] as const

function isPreviewMode(value: unknown): value is PreviewMode {
  return typeof value === 'string' && ALLOWED_PREVIEW_MODES.has(value as PreviewMode)
}

export function loadPreviewMode(): PreviewMode {
  if (typeof localStorage === 'undefined') return 'sequential'
  try {
    const current = localStorage.getItem(UI_PREVIEW_MODE_KEY)
    if (isPreviewMode(current)) {
      return current
    }
    const legacy = localStorage.getItem(LEGACY_PREVIEW_MODE_KEY)
    if (isPreviewMode(legacy)) {
      try {
        localStorage.setItem(UI_PREVIEW_MODE_KEY, legacy)
        localStorage.removeItem(LEGACY_PREVIEW_MODE_KEY)
      } catch {
        // Ignore migration write errors
      }
      return legacy
    }
    if (legacy !== null) {
      try {
        localStorage.removeItem(LEGACY_PREVIEW_MODE_KEY)
      } catch {
        // Ignore cleanup errors
      }
    }
  } catch {
    // Ignore storage read failures
  }
  return 'sequential'
}

export function savePreviewMode(mode: PreviewMode): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(UI_PREVIEW_MODE_KEY, mode)
  } catch {
    // Ignore storage write failures
  }
}

export function loadPreviewZoom(): 'auto' | number {
  if (typeof localStorage === 'undefined') return 'auto'
  try {
    const raw = localStorage.getItem(UI_PREVIEW_ZOOM_KEY)
    if (!raw || raw === 'auto') return 'auto'
    const num = Number(raw)
    if (
      Number.isFinite(num) &&
      ALLOWED_ZOOM_VALUES.some((allowed) => Math.abs(allowed - num) < 1e-6)
    ) {
      return num
    }
  } catch {
    // Ignore storage read failures
  }
  return 'auto'
}

export function savePreviewZoom(zoom: 'auto' | number): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(
      UI_PREVIEW_ZOOM_KEY,
      zoom === 'auto' ? 'auto' : String(zoom),
    )
  } catch {
    // Ignore storage write failures
  }
}

export function loadSharedPcMode(): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    return localStorage.getItem(UI_SHARED_PC_MODE_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveSharedPcMode(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(UI_SHARED_PC_MODE_KEY, enabled ? 'true' : 'false')
  } catch {
    // Ignore storage write failures
  }
}

export function loadEditorViewMode(): EditorViewMode {
  if (typeof localStorage === 'undefined') return 'focus'
  try {
    const raw = localStorage.getItem(UI_EDITOR_VIEW_MODE_KEY)
    return raw === 'all' ? 'all' : 'focus'
  } catch {
    return 'focus'
  }
}

export function saveEditorViewMode(mode: EditorViewMode): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(UI_EDITOR_VIEW_MODE_KEY, mode)
  } catch {
    // Ignore storage write failures
  }
}

export function loadEditorTheme(): EditorTheme {
  if (typeof localStorage === 'undefined') return 'sumire'
  try {
    const raw = localStorage.getItem(UI_EDITOR_THEME_KEY)
    if (raw === 'default') return 'default'
    if (raw === 'tigers') return 'tigers'
    return 'sumire'
  } catch {
    return 'sumire'
  }
}

export function saveEditorTheme(theme: EditorTheme): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(UI_EDITOR_THEME_KEY, theme)
  } catch {
    // Ignore storage write failures
  }
}
