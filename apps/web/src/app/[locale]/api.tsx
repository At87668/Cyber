import type { AggregateRoot } from '@mx-space/api-client'
import { simpleCamelcaseKeys } from '@mx-space/api-client'
import { headers } from 'next/headers'
import { getLocale } from 'next-intl/server'
import { $fetch } from 'ofetch'

import { defaultThemeConfig } from '~/app.default.theme-config'
import { appStaticConfig } from '~/app.static.config'
import { REQUEST_LOCALE } from '~/constants/system'
import { attachServerFetch } from '~/lib/attach-fetch'
import { deepMerge } from '~/lib/lodash'
import { getQueryClient } from '~/lib/query-client.server'
import { apiClient } from '~/lib/request'
import { fetchThemeI18n, resolveThemeI18n } from '~/lib/theme-i18n'

const cacheTime = appStaticConfig.cache.enabled
  ? appStaticConfig.cache.ttl.aggregation
  : 1
export const fetchAggregationData = async () => {
  await attachServerFetch()

  // Read the resolved locale from the request header (set by the proxy), falling
  // back to next-intl. This stays correct even in non-layout contexts such as
  // `generateMetadata`, where `setRequestLocale` may not have run yet.
  const { get } = await headers()
  const locale = get(REQUEST_LOCALE) || (await getLocale())

  const queryClient = getQueryClient()
  const fetcher = async () => {
    const rawResponse = await $fetch(apiClient.aggregate.proxy.toString(true), {
      params: {
        theme: 'cyber',
      },
    }).then(simpleCamelcaseKeys)

    // Unwrap server response envelope { data: ..., meta?: ... }
    const data = (rawResponse?.data ?? rawResponse) as AggregateRoot & {
      theme: AppThemeConfig
    }

    const theme = data.theme
      ? deepMerge(defaultThemeConfig, data.theme)
      : defaultThemeConfig

    const i18nDict = await fetchThemeI18n(locale)

    return {
      ...data,
      theme: resolveThemeI18n(theme, i18nDict),
    }
  }

  return queryClient.fetchQuery({
    // The locale is part of the key because `getQueryClient()` returns a shared
    // singleton; otherwise different-language requests would share the same
    // cached (wrong-language) theme.
    queryKey: ['aggregate', 'cyber', locale],
    queryFn: fetcher,
    staleTime: cacheTime,
    gcTime: cacheTime,
  })
}
