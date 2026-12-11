export interface AppEnvConfig {
  apiBaseUrl: string
  enableStreaming: boolean
  enableFeedback: boolean
  enableMemory: boolean
  serviceDeskUrl: string
}

function normalizeBaseUrl(rawUrl: string | undefined): string {
  const value = rawUrl?.trim()
  if (!value) {
    return 'http://127.0.0.1:8000'
  }
  return value.replace(/\/+$/, '')
}

function parseBooleanFlag(rawValue: string | undefined, defaultValue: boolean): boolean {
  if (rawValue === undefined || rawValue.trim() === '') {
    return defaultValue
  }
  return rawValue.trim().toLowerCase() === 'true'
}

export function getEnvConfig(): AppEnvConfig {
  return {
    apiBaseUrl: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
    enableStreaming: parseBooleanFlag(import.meta.env.VITE_ENABLE_STREAMING, false),
    enableFeedback: parseBooleanFlag(import.meta.env.VITE_ENABLE_FEEDBACK, false),
    enableMemory: parseBooleanFlag(import.meta.env.VITE_ENABLE_MEMORY, false),
    serviceDeskUrl: import.meta.env.VITE_SERVICE_DESK_URL?.trim() ?? '',
  }
}

export const env: AppEnvConfig = getEnvConfig()
