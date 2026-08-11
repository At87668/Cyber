import 'server-only'

import { API_URL } from '~/constants/env'
import { $fetch } from '~/lib/fetch/fetch.server'
import { get } from '~/lib/lodash'

const I18N_PLACEHOLDER_PATTERN = /^\$i18n\.([\w.]+)$/

type I18nDict = Record<string, unknown>

/**
 * Fetch a theme i18n dictionary from the public snippet route
 * `API_URL + /s/i18n/{locale}` (e.g. `/api/v3/s/i18n/en`).
 *
 * The route is served by the core `SnippetRouteController` and requires no
 * authentication. Returns `{}` on any failure so a missing dictionary never
 * breaks the page.
 */
export const fetchThemeI18n = async (locale: string): Promise<I18nDict> => {
  try {
    const url = `${API_URL}/s/i18n/${locale}`
    const res = await $fetch<I18nDict>(url)
    if (res && typeof res === 'object') return res
    return {}
  } catch {
    return {}
  }
}

/**
 * Recursively replace every string value that matches `$i18n.{namespace}.{key}`
 * with the corresponding entry from the dictionary.
 *
 * The dictionary is looked up by the dotted path after `$i18n.`, e.g.
 * `$i18n.footer.about` → `get(dict, 'footer.about')`. If the dictionary or the
 * key is missing, the original placeholder is kept. Returns a new object and
 * never mutates the input.
 */
export const resolveThemeI18n = <T>(value: T, dict: I18nDict): T => {
  if (typeof value === 'string') {
    const match = value.match(I18N_PLACEHOLDER_PATTERN)
    if (!match) return value

    const translated = get(dict, match[1])
    if (typeof translated === 'string') return translated as unknown as T
    return value
  }

  if (Array.isArray(value)) {
    return value.map((item) => resolveThemeI18n(item, dict)) as unknown as T
  }

  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {}
    for (const key of Object.keys(value)) {
      result[key] = resolveThemeI18n(
        (value as Record<string, unknown>)[key],
        dict,
      )
    }
    return result as unknown as T
  }

  return value
}
