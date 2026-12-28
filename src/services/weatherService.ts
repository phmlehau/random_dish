export type WeatherCondition = 'sunny_hot' | 'rainy' | 'cool' | 'mild'

export interface LiveWeather {
  temperature: number
  condition: WeatherCondition
  label: string
  emoji: string
  foodSuggestion: string
  recommendedTemp: 'nong' | 'mat' | 'ca_hai'
  recommendedCategories: string[]
  isLive: boolean
}

export const WEATHER_PRESETS: Record<
  WeatherCondition,
  Omit<LiveWeather, 'temperature' | 'isLive'> & { defaultTemp: number }
> = {
  sunny_hot: {
    condition: 'sunny_hot',
    defaultTemp: 33,
    label: 'Nắng nóng oi bức',
    emoji: '☀️',
    foodSuggestion: 'Trời nắng nóng quá! Hợp đồ mát lạnh, sushi, bún chả, gỏi cuốn hoặc quán có máy lạnh mát rượi.',
    recommendedTemp: 'mat',
    recommendedCategories: ['han_nhat', 'cafe', 'kho', 'au'],
  },
  rainy: {
    condition: 'rainy',
    defaultTemp: 25,
    label: 'Trời đang mưa',
    emoji: '🌧️',
    foodSuggestion: 'Trời mưa lâm râm mà xì xụp nồi lẩu nóng, đồ nướng hoặc tô phở / bún bò bốc khói thì hết nước chấm!',
    recommendedTemp: 'nong',
    recommendedCategories: ['lau_nuong', 'nuoc', 'an_vat'],
  },
  cool: {
    condition: 'cool',
    defaultTemp: 21,
    label: 'Se lạnh / Gió mát',
    emoji: '🌬️',
    foodSuggestion: 'Trời mát mẻ se lạnh thế này rủ nhau đi ăn nướng BBQ, lẩu nóng, ốc xào hoặc món nước cay ấm bụng đi!',
    recommendedTemp: 'nong',
    recommendedCategories: ['lau_nuong', 'nuoc', 'an_vat', 'han_nhat'],
  },
  mild: {
    condition: 'mild',
    defaultTemp: 28,
    label: 'Trời đẹp dễ chịu',
    emoji: '🌤️',
    foodSuggestion: 'Thời tiết đẹp, ăn gì cũng hợp! Quẹt nhanh vài cái hoặc quay vòng quay chốt đơn luôn!',
    recommendedTemp: 'ca_hai',
    recommendedCategories: ['nuoc', 'kho', 'lau_nuong', 'han_nhat', 'au', 'an_vat'],
  },
}

function mapWmoCodeToCondition(code: number, tempC: number): WeatherCondition {
  // WMO weather interpretation codes: 51-67 drizzle/rain, 80-82 showers, 95-99 thunderstorm
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) {
    return 'rainy'
  }
  if (tempC >= 31) return 'sunny_hot'
  if (tempC <= 23) return 'cool'
  return 'mild'
}

export async function fetchLiveWeather(lat: number, lng: number): Promise<LiveWeather> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code&timezone=auto`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    if (!res.ok) throw new Error('weather api failed')
    const data = await res.json()
    const temp = Math.round(data?.current?.temperature_2m ?? 28)
    const code = Number(data?.current?.weather_code ?? 0)
    const condition = mapWmoCodeToCondition(code, temp)
    const preset = WEATHER_PRESETS[condition]

    return {
      temperature: temp,
      condition,
      label: preset.label,
      emoji: preset.emoji,
      foodSuggestion: preset.foodSuggestion,
      recommendedTemp: preset.recommendedTemp,
      recommendedCategories: preset.recommendedCategories,
      isLive: true,
    }
  } catch {
    const preset = WEATHER_PRESETS.mild
    return {
      temperature: preset.defaultTemp,
      condition: 'mild',
      label: preset.label,
      emoji: preset.emoji,
      foodSuggestion: preset.foodSuggestion,
      recommendedTemp: preset.recommendedTemp,
      recommendedCategories: preset.recommendedCategories,
      isLive: false,
    }
  }
}
