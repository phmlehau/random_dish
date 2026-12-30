import { FoodCategory, FoodPlace, HungerLevel, PriceLevel, TempType } from '../types'

export interface AreaSearchResult {
  displayName: string
  shortName: string
  lat: number
  lng: number
}

export function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c * 100) / 100
}

export function formatDistance(distanceKm?: number): string | null {
  if (typeof distanceKm !== 'number') return null
  if (distanceKm < 1) {
    return `${Math.max(20, Math.round(distanceKm * 1000))} m`
  }
  return `${distanceKm.toFixed(1)} km`
}

export interface GpsFixResult {
  lat: number
  lng: number
  accuracyMeters: number
  isCoarse: boolean
}

/**
 * High-accuracy GPS lock using watchPosition:
 * - Forces fresh coordinates (maximumAge: 0, no stale cached cell-tower fix)
 * - Refines for up to 4.5s and locks IMMEDIATELY once accuracy <= 35m
 * - Always picks the reading with the smallest accuracy radius
 */
export function getHighAccuracyGpsPosition(
  onProgress?: (accuracyMeters: number) => void
): Promise<GpsFixResult> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Trình duyệt không hỗ trợ định vị GPS'))
      return
    }

    let bestPos: GeolocationPosition | null = null
    let finished = false
    let watchId: number | null = null

    const finalize = (err?: GeolocationPositionError) => {
      if (finished) return
      finished = true
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId)
        } catch {
          // ignore
        }
      }
      clearTimeout(refineTimer)
      clearTimeout(hardTimer)

      if (bestPos) {
        const acc = Math.round(bestPos.coords.accuracy || 999)
        resolve({
          lat: bestPos.coords.latitude,
          lng: bestPos.coords.longitude,
          accuracyMeters: acc,
          isCoarse: acc > 250,
        })
      } else {
        const msg =
          err?.code === 1
            ? 'Bạn chưa cấp quyền Vị trí cho trang web này!'
            : 'Không lấy được tín hiệu GPS — hãy bật Vị trí (GPS) trên máy hoặc nhập địa chỉ thủ công nhé!'
        reject(new Error(msg))
      }
    }

    // Once we have at least 1 reading, wait up to 4.5s for GPS satellites to sharpen it
    let refineTimer: ReturnType<typeof setTimeout> = setTimeout(() => {
      if (bestPos) finalize()
    }, 4500)

    // Absolute hard timeout if device never yields any position
    const hardTimer = setTimeout(() => {
      finalize()
    }, 11000)

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = pos.coords.accuracy || 9999
        if (!bestPos || acc < (bestPos.coords.accuracy || 9999)) {
          bestPos = pos
          onProgress?.(Math.round(acc))
        }

        // Lock immediately once GPS is pinpoint accurate (<= 35m)!
        if (acc <= 35) {
          finalize()
          return
        }

        // Start a shorter 3.2s refinement window from the first fix
        if (bestPos === pos) {
          clearTimeout(refineTimer)
          refineTimer = setTimeout(() => finalize(), 3200)
        }
      },
      (err) => {
        if (bestPos) {
          finalize()
        } else {
          finalize(err)
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000,
      }
    )
  })
}

export function formatVietnameseAddress(addr: Record<string, string> | undefined, fallback = ''): {
  fullAddress: string
  shortAddress: string
} {
  if (!addr) {
    return { fullAddress: fallback, shortAddress: fallback }
  }

  const house = addr.house_number || ''
  const road = addr.road || addr.pedestrian || addr.footway || addr.residential || ''
  const streetLine = [house, road].filter(Boolean).join(' ').trim()
  // Prefer true Ward (Phường/Xã in suburb) over noisy Quarter ("Khu phố X")
  const ward = addr.suburb || addr.village || addr.neighbourhood || addr.quarter || addr.hamlet || ''
  const district = addr.city_district || addr.district || addr.county || addr.town || ''
  const city = addr.city || addr.state || ''

  const allParts = [streetLine, ward, district, city].filter(Boolean)
  // Deduplicate adjacent identical labels
  const uniqueParts = allParts.filter(
    (part, i) => i === 0 || part.toLowerCase() !== allParts[i - 1].toLowerCase()
  )

  const fullAddress = uniqueParts.join(', ') || fallback
  const shortAddress =
    [streetLine || ward, district || city].filter(Boolean).join(', ') || fullAddress

  return { fullAddress, shortAddress }
}

const exactAddressCache = new Map<string, string>()
const inflightAddressRequests = new Map<string, Promise<string | null>>()

export function needsExactAddressResolution(place: Pick<FoodPlace, 'address' | 'source' | 'lat' | 'lng'>): boolean {
  if (place.source === 'street_food') return false
  if (typeof place.lat !== 'number' || typeof place.lng !== 'number') return false
  return (
    place.address.startsWith('Khu vực ') ||
    place.address.startsWith('Gần tọa độ') ||
    /\(\d+\.\d+,\s*\d+\.\d+\)/.test(place.address)
  )
}

export async function reverseGeocodeExactAddress(lat: number, lng: number): Promise<string | null> {
  const key = `${lat.toFixed(5)},${lng.toFixed(5)}`
  if (exactAddressCache.has(key)) {
    return exactAddressCache.get(key)!
  }
  if (inflightAddressRequests.has(key)) {
    return inflightAddressRequests.get(key)!
  }

  const promise = (async () => {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&accept-language=vi&addressdetails=1`
      const res = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!res.ok) return null
      const data = await res.json()
      const { fullAddress } = formatVietnameseAddress(data.address, data.display_name || '')
      if (fullAddress) {
        exactAddressCache.set(key, fullAddress)
        return fullAddress
      }
      return null
    } catch {
      return null
    } finally {
      inflightAddressRequests.delete(key)
    }
  })()

  inflightAddressRequests.set(key, promise)
  return promise
}

function cleanGoogleMapsQueryPart(text: string): string {
  return text
    .replace(/\b(khu phố|tổ dân phố|tổ|ấp|thôn)\s*[0-9a-zA-Z]+,?\s*/gi, '')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/^,\s*|,\s*$/g, '')
    .trim()
}

export function buildGoogleMapsSearchUrl(
  place: Pick<FoodPlace, 'name' | 'address' | 'area' | 'lat' | 'lng' | 'googleMapsUrl' | 'source' | 'searchKeyword'>
): string {
  if (place.googleMapsUrl && place.googleMapsUrl.startsWith('http')) {
    return place.googleMapsUrl
  }
  if (place.source === 'street_food') {
    const keyword = place.searchKeyword || place.name
    if (typeof place.lat === 'number' && typeof place.lng === 'number') {
      return `https://www.google.com/maps/search/${encodeURIComponent(keyword)}/@${place.lat},${place.lng},15z`
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${keyword} gần ${place.area}`)}`
  }

  const cleanAddr = cleanGoogleMapsQueryPart(place.address || '')
  const cleanArea = cleanGoogleMapsQueryPart(place.area || '')
  const cityToken = cleanArea.split(',').pop()?.trim() || ''
  const needsCity =
    cityToken.length > 0 && !cleanAddr.toLowerCase().includes(cityToken.toLowerCase())

  const query =
    cleanAddr && !cleanAddr.startsWith('Khu vực')
      ? `${place.name}, ${cleanAddr}${needsCity ? `, ${cityToken}` : ''}`
      : place.lat && place.lng
        ? `${place.lat},${place.lng}`
        : `${place.name}${cityToken ? `, ${cityToken}` : ''}`

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export function buildGoogleMapsDirectionUrl(
  place: Pick<FoodPlace, 'name' | 'address' | 'area' | 'lat' | 'lng' | 'source' | 'searchKeyword'>
): string {
  if (place.source === 'street_food') {
    return buildGoogleMapsSearchUrl(place)
  }
  if (place.lat && place.lng) {
    return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${place.name}, ${place.address}`)}`
}

function detectStreetFood(name: string, amenity: string, shop: string, tags: Record<string, string>): boolean {
  if (amenity === 'street_vendor' || amenity === 'fast_food' || tags.outdoor_seating === 'yes') {
    return true
  }
  const text = `${name} ${shop} ${tags.cuisine || ''}`.toLowerCase()
  return /(vỉa hè|via he|bình dân|binh dan|bánh mì|banh mi|bánh tráng|banh trang|bột chiên|bot chien|phá lấu|pha lau|ốc |oc |hủ tiếu|hu tieu|bún riêu|bun rieu|bún bò|bun bo|bún đậu|bun dau|bún chả|bun cha|phở |pho |cơm tấm|com tam|cơm bình dân|xôi |xoi |chè |che |cháo |chao |bánh xèo|banh xeo|bánh cuốn|banh cuon|bánh khọt|gỏi cuốn|nem nướng|cá viên|xiên|trà chanh|trà tắc|nước mía|súp cua|chân gà|mì gõ|gánh|xe đẩy)/i.test(
    text
  )
}

function classifyOsmPlace(
  name: string,
  amenity: string,
  shop: string,
  cuisine: string,
  isStreetFood: boolean
): {
  category: FoodCategory
  dishType: string
  priceLevel: PriceLevel
  temp: TempType
  hunger: HungerLevel
  emoji: string
  accentColor: string
  vibeTags: string[]
} {
  const text = `${name} ${cuisine} ${amenity} ${shop}`.toLowerCase()

  if (/(lẩu|lau|nướng|nuong|bbq|gogi|kichi|haidilao|manwah|king bbq|sumo|buffet|yakiniku|hotpot|chân gà nướng)/i.test(text)) {
    return {
      category: 'lau_nuong',
      dishType: /lẩu|lau|hotpot|haidilao|manwah|kichi/i.test(text) ? 'Lẩu nóng hổi' : 'Đồ nướng BBQ',
      priceLevel: /(haidilao|manwah|gogi|sumo|king bbq|buffet)/i.test(text) ? 3 : isStreetFood ? 1 : 2,
      temp: 'nong',
      hunger: 'no_cang',
      emoji: /lẩu|lau|hotpot/i.test(text) ? '🍲' : '🥩',
      accentColor: '#DC2626',
      vibeTags: isStreetFood ? ['Vỉa hè', 'Nướng/Lẩu bình dân', 'Tụ tập tối'] : ['Ấm bụng', 'Ngồi lâu tâm sự', 'No căng'],
    }
  }

  if (/(sushi|ramen|udon|japanese|nhật|tokbokki|dookki|korean|hàn|kimchi|dimsum|trung hoa|chinese|thai|thái|sashimi|izakaya|mì cay)/i.test(text)) {
    return {
      category: 'han_nhat',
      dishType: /(sushi|sashimi|ramen|udon|japanese|nhật)/i.test(text)
        ? 'Món Nhật (Sushi / Ramen)'
        : /(korean|hàn|tokbokki|dookki|mì cay)/i.test(text)
          ? 'Món Hàn Quốc / Mì cay'
          : /(thai|thái)/i.test(text)
            ? 'Món Thái chua cay'
            : 'Ẩm thực Á',
      priceLevel: /(sushi|sashimi|izakaya|dimsum)/i.test(text) ? 3 : 2,
      temp: /(sushi|sashimi)/i.test(text) ? 'mat' : 'nong',
      hunger: 'vua',
      emoji: /(sushi|sashimi)/i.test(text) ? '🍣' : '🥘',
      accentColor: '#E11D48',
      vibeTags: ['Đổi gió', 'Hẹn hò xinh', 'Có máy lạnh'],
    }
  }

  if (/(phở|pho|bún|bun|hủ tiếu|hu tieu|mì|mi |cháo|chao|bánh canh|banh canh|phá lấu|pha lau|noodle|soup)/i.test(text)) {
    const dishType = /(phở|pho)/i.test(text)
      ? 'Phở nóng hổi'
      : /(bún bò|bun bo)/i.test(text)
        ? 'Bún bò đậm đà'
        : /(bún riêu|bun rieu)/i.test(text)
          ? 'Bún riêu cua ốc'
          : /(bún chả|bun cha)/i.test(text)
            ? 'Bún chả'
            : /(hủ tiếu|hu tieu)/i.test(text)
              ? 'Hủ tiếu'
              : /(phá lấu|pha lau)/i.test(text)
                ? 'Phá lấu nóng'
                : /(cháo|chao)/i.test(text)
                  ? 'Cháo nóng'
                  : /(bánh canh|banh canh)/i.test(text)
                    ? 'Bánh canh'
                    : 'Món nước Việt Nam'
    return {
      category: 'nuoc',
      dishType,
      priceLevel: 1,
      temp: 'nong',
      hunger: 'vua',
      emoji: '🍜',
      accentColor: '#EA580C',
      vibeTags: isStreetFood ? ['Vỉa hè / Bình dân', 'Nhanh gọn', 'Chuẩn vị Việt'] : ['Dễ ăn', 'Nhanh gọn', 'Chuẩn vị Việt'],
    }
  }

  if (/(pizza|burger|pasta|steak|kfc|jollibee|lotteria|mcdonald|popeyes|texas|italian|french|western|american|bít tết|spaghetti)/i.test(text)) {
    return {
      category: 'au',
      dishType: /pizza/i.test(text)
        ? 'Pizza & Mì Ý'
        : /(kfc|jollibee|lotteria|popeyes|texas|burger|mcdonald)/i.test(text)
          ? 'Gà rán & Burger'
          : 'Món Âu / Steak',
      priceLevel: /(steak|4p|italian|french)/i.test(text) ? 3 : 2,
      temp: 'nong',
      hunger: 'no_cang',
      emoji: /pizza/i.test(text) ? '🍕' : /burger|kfc|jollibee/i.test(text) ? '🍔' : '🍝',
      accentColor: '#2563EB',
      vibeTags: ['Hiện đại', 'Có máy lạnh', 'Dễ chốt đơn'],
    }
  }

  if (
    /(ốc|oc |hải sản|hai san|seafood|bánh tráng|banh trang|ăn vặt|an vat|chè|che |kem|ice_cream|bánh xèo|banh xeo|bánh khọt|gỏi cuốn|nem nướng|bánh mì|banh mi|bột chiên|bot chien|cá viên|xiên|súp cua|bánh cuốn|banh cuon|bakery|pastry)/i.test(
      text
    )
  ) {
    return {
      category: 'an_vat',
      dishType: /(ốc|oc |hải sản|hai san|seafood)/i.test(text)
        ? 'Ốc & Hải sản'
        : /(chè|che |kem|ice_cream)/i.test(text)
          ? 'Chè & Kem mát lạnh'
          : /(bánh mì|banh mi)/i.test(text)
            ? 'Bánh mì giòn rụm'
            : /(bánh tráng|banh trang)/i.test(text)
              ? 'Bánh tráng vỉa hè'
              : /(bánh xèo|banh xeo|bánh khọt)/i.test(text)
                ? 'Bánh xèo / Bánh khọt'
                : 'Ăn vặt & Vỉa hè',
      priceLevel: /(hải sản|hai san|seafood)/i.test(text) ? 2 : 1,
      temp: /(chè|che |kem|ice_cream|gỏi cuốn)/i.test(text) ? 'mat' : 'ca_hai',
      hunger: /(hải sản|ốc|bánh xèo)/i.test(text) ? 'vua' : 'nhe',
      emoji: /(ốc|hải sản|seafood)/i.test(text) ? '🐚' : /(chè|kem|ice_cream)/i.test(text) ? '🍧' : /(bánh mì|banh mi)/i.test(text) ? '🥖' : '🥟',
      accentColor: '#9333EA',
      vibeTags: isStreetFood ? ['Vỉa hè', 'Ăn vặt vui miệng', 'Giá rẻ'] : ['Lê la tán gẫu', 'Nhâm nhi vui miệng', 'Giá dễ thương'],
    }
  }

  if (
    amenity === 'cafe' ||
    shop === 'tea' ||
    shop === 'coffee' ||
    shop === 'beverages' ||
    /(cafe|coffee|cà phê|ca phe|trà sữa|tra sua|trà chanh|trà tắc|nước mía|tea|highlands|phúc long|katinat|gong cha|tocotoco|mixue|phê la|starbucks|koi)/i.test(
      text
    )
  ) {
    return {
      category: 'cafe',
      dishType: /(trà sữa|tra sua|gong cha|tocotoco|koi|mixue|phê la)/i.test(text)
        ? 'Trà sữa & Đồ uống'
        : /(trà chanh|trà tắc|nước mía)/i.test(text)
          ? 'Trà chanh / Giải khát vỉa hè'
          : 'Cafe & Ăn nhẹ',
      priceLevel: 1,
      temp: 'mat',
      hunger: 'nhe',
      emoji: /(trà sữa|tra sua|tea|mixue|koi|trà chanh)/i.test(text) ? '🧋' : '☕',
      accentColor: '#059669',
      vibeTags: isStreetFood ? ['Vỉa hè hóng gió', 'Mát lạnh', 'Giá mềm'] : ['Mát mẻ chill', 'Ngồi nói chuyện', 'Ăn nhẹ'],
    }
  }

  if (/(cơm|com |xôi|xoi|bún đậu|bun dau|gà|ga |vịt|vit )/i.test(text)) {
    return {
      category: 'kho',
      dishType: /(cơm tấm|com tam)/i.test(text)
        ? 'Cơm tấm'
        : /(bún đậu|bun dau)/i.test(text)
          ? 'Bún đậu mắm tôm'
          : /(xôi|xoi)/i.test(text)
            ? 'Xôi mặn / Xôi gà'
            : 'Cơm & Món mặn',
      priceLevel: 1,
      temp: 'nong',
      hunger: 'no_cang',
      emoji: '🍛',
      accentColor: '#D97706',
      vibeTags: isStreetFood ? ['Bình dân / Vỉa hè', 'No chắc bụng', 'Quốc dân'] : ['No chắc bụng', 'Ăn trưa/tối', 'Quen thuộc'],
    }
  }

  return {
    category: 'kho',
    dishType: cuisine ? `Quán ăn (${cuisine.replace(/_/g, ' ')})` : isStreetFood ? 'Quán ăn bình dân / vỉa hè' : 'Quán ăn khu vực',
    priceLevel: isStreetFood ? 1 : 2,
    temp: 'ca_hai',
    hunger: 'vua',
    emoji: isStreetFood ? '🛵' : '🍽️',
    accentColor: '#FF5A36',
    vibeTags: isStreetFood ? ['Vỉa hè / Bình dân', 'Ngay gần khu vực'] : ['Ngay gần khu vực', 'Đáng thử', 'Mở trên Google Maps'],
  }
}

export async function searchAreaNominatim(query: string): Promise<AreaSearchResult[]> {
  const q = query.trim()
  if (!q) return []

  // Fast Path: Photon API (Komoot OSM Elasticsearch — typically responds in 200-400ms!)
  const fetchPhoton = async (): Promise<AreaSearchResult[]> => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q + ' Vietnam')}&limit=6&lat=14.0583&lon=108.2772`
      const res = await fetch(url, { signal: controller.signal })
      if (!res.ok) throw new Error('photon fail')
      const data = await res.json()
      const features = Array.isArray(data?.features) ? data.features : []
      const mapped = features
        .filter((f: any) => {
          const country = (f?.properties?.countrycode || f?.properties?.country || '').toLowerCase()
          return !country || country === 'vn' || country.includes('viet')
        })
        .map((f: any) => {
          const p = f.properties || {}
          const [lng, lat] = f.geometry?.coordinates || [0, 0]
          const streetLine = [p.housenumber, p.street || p.name].filter(Boolean).join(' ').trim()
          const parts = [streetLine, p.district || p.locality, p.city || p.county || p.state].filter(Boolean)
          const unique = parts.filter(
            (v: string, i: number) => i === 0 || v.toLowerCase() !== parts[i - 1].toLowerCase()
          )
          const displayName = unique.join(', ') || p.name || q
          const shortName = unique.slice(0, 2).join(', ') || displayName
          return { displayName, shortName, lat, lng }
        })
        .filter((r: AreaSearchResult) => r.lat !== 0 && r.lng !== 0)
      if (mapped.length === 0) throw new Error('photon empty')
      return mapped
    } finally {
      clearTimeout(timer)
    }
  }

  // Backup Path: Nominatim (accurate for Vietnamese house numbers & alleys/hẻm)
  const fetchNominatim = async (): Promise<AreaSearchResult[]> => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5500)
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&countrycodes=vn&limit=6&accept-language=vi&addressdetails=1`
      const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal })
      if (!res.ok) throw new Error('nominatim fail')
      const data = await res.json()
      const mapped = (data || []).map((item: any) => {
        const { fullAddress, shortAddress } = formatVietnameseAddress(item.address, item.display_name)
        return {
          displayName: fullAddress || item.display_name,
          shortName: shortAddress,
          lat: parseFloat(item.lat),
          lng: parseFloat(item.lon),
        }
      })
      if (mapped.length === 0) throw new Error('nominatim empty')
      return mapped
    } finally {
      clearTimeout(timer)
    }
  }

  // Race Photon and Nominatim in parallel — fastest valid result wins immediately!
  try {
    return await Promise.any([fetchPhoton(), fetchNominatim()])
  } catch {
    return []
  }
}

export async function reverseGeocodeNominatim(lat: number, lng: number): Promise<{ name: string; shortName: string }> {
  // Primary: Nominatim zoom=18 with Vietnamese locale (most accurate street + Phường + Quận in VN!)
  const fetchNomRev = async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4200)
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&accept-language=vi&addressdetails=1`
      const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal })
      if (!res.ok) throw new Error('reverse failed')
      const data = await res.json()
      const { fullAddress, shortAddress } = formatVietnameseAddress(data.address, data.display_name)
      if (!fullAddress) throw new Error('empty')
      return { name: fullAddress, shortName: shortAddress || fullAddress }
    } finally {
      clearTimeout(timer)
    }
  }

  // Fallback 1: BigDataCloud Free Reverse Geocode (very accurate VN Phường/Quận/Thành phố)
  const fetchBigDataCloudRev = async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3200)
    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=vi`
      const res = await fetch(url, { signal: controller.signal })
      if (!res.ok) throw new Error('bdc fail')
      const data = await res.json()
      const parts = [data.locality, data.city || data.principalSubdivision].filter(Boolean)
      const unique = parts.filter(
        (v: string, i: number) => i === 0 || v.toLowerCase() !== parts[i - 1].toLowerCase()
      )
      const name = unique.join(', ')
      if (!name) throw new Error('bdc empty')
      return { name, shortName: name }
    } finally {
      clearTimeout(timer)
    }
  }

  // Fallback 2: Photon
  const fetchPhotonRev = async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3000)
    try {
      const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`, {
        signal: controller.signal,
      })
      if (!res.ok) throw new Error('photon rev fail')
      const data = await res.json()
      const p = data?.features?.[0]?.properties
      if (!p) throw new Error('empty')
      const streetLine = [p.housenumber, p.street || p.name].filter(Boolean).join(' ').trim()
      const parts = [streetLine, p.district || p.locality, p.city || p.county || p.state].filter(Boolean)
      const unique = parts.filter(
        (v: string, i: number) => i === 0 || v.toLowerCase() !== parts[i - 1].toLowerCase()
      )
      const name = unique.join(', ')
      if (!name) throw new Error('no name')
      return { name, shortName: unique.slice(0, 2).join(', ') || name }
    } finally {
      clearTimeout(timer)
    }
  }

  // Always prefer Nominatim first so Photon never overrides accurate VN street/ward names
  try {
    return await fetchNomRev()
  } catch {
    try {
      return await Promise.any([fetchBigDataCloudRev(), fetchPhotonRev()])
    } catch {
      return {
        name: `Tọa độ (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        shortName: `Vị trí (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      }
    }
  }
}

const PLACES_CACHE_PREFIX = 'chon_mon_places_cache_v3_'
const PLACES_CACHE_TTL_MS = 2 * 60 * 60 * 1000 // 2 hours persistent cache in localStorage for 0ms cold-start!

function getCachedPlaces(lat: number, lng: number, radiusMeters: number): FoodPlace[] | null {
  try {
    const key = `${PLACES_CACHE_PREFIX}${lat.toFixed(3)}_${lng.toFixed(3)}_${radiusMeters}`
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { savedAt: number; places: FoodPlace[] }
    if (Date.now() - parsed.savedAt > PLACES_CACHE_TTL_MS) return null
    return parsed.places
  } catch {
    return null
  }
}

function setCachedPlaces(lat: number, lng: number, radiusMeters: number, places: FoodPlace[]): void {
  try {
    const key = `${PLACES_CACHE_PREFIX}${lat.toFixed(3)}_${lng.toFixed(3)}_${radiusMeters}`
    // Keep at most 3 cached areas in localStorage so phone storage stays super light
    const existingKeys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(PLACES_CACHE_PREFIX) && k !== key) {
        existingKeys.push(k)
      }
    }
    if (existingKeys.length >= 3) {
      existingKeys.slice(0, existingKeys.length - 2).forEach((k) => localStorage.removeItem(k))
    }
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), places }))
  } catch {
    // ignore quota errors
  }
}

export async function fetchNearbyPlacesOverpass(
  lat: number,
  lng: number,
  radiusMeters: number,
  areaShortName: string,
  externalSignal?: AbortSignal
): Promise<FoodPlace[]> {
  const safeRadius = Math.min(Math.max(radiusMeters, 500), 5000)

  // Instant 0ms return if recently scanned!
  const cached = getCachedPlaces(lat, lng, safeRadius)
  if (cached && cached.length > 0) {
    return cached
  }

  const buildQuery = (rad: number, strictAddrOnServer: boolean) => {
    const addrFilter = strictAddrOnServer ? '["addr:street"]' : ''
    return `
[out:json][timeout:10];
(
  nwr["amenity"~"^(restaurant|fast_food|cafe|food_court|ice_cream|street_vendor|pub|bar)$"]["name"]${addrFilter}(around:${rad},${lat},${lng});
  node["shop"~"^(bakery|pastry|tea|coffee|beverages|ice_cream|deli|food|seafood)$"]["name"]${addrFilter}(around:${rad},${lat},${lng});
);
out center 160;
`
  }

  const endpoints = [
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ]

  // Race all 3 Overpass mirrors IN PARALLEL — first server to respond wins in ~1-2s!
  const runOverpassRace = async (queryText: string, timeoutMs = 7500): Promise<any | null> => {
    const controllers = endpoints.map(() => new AbortController())

    const onExternalAbort = () => controllers.forEach((c) => c.abort())
    externalSignal?.addEventListener('abort', onExternalAbort)

    const promises = endpoints.map(async (endpoint, idx) => {
      const controller = controllers[idx]
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(queryText)}`,
          signal: controller.signal,
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        if (!data || !Array.isArray(data.elements)) throw new Error('invalid payload')
        // Cancel slower mirrors immediately!
        controllers.forEach((c, i) => {
          if (i !== idx) c.abort()
        })
        return data
      } finally {
        clearTimeout(timer)
      }
    })

    try {
      return await Promise.any(promises)
    } catch {
      return null
    } finally {
      externalSignal?.removeEventListener('abort', onExternalAbort)
    }
  }

  let json = await runOverpassRace(buildQuery(safeRadius, true), 7500)

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  // Fallback to tighter 2.5km radius if 5km was too heavy
  if (!json && safeRadius > 2500) {
    json = await runOverpassRace(buildQuery(2500, true), 6500)
  }

  // If quiet town has very few addr:street entries, try broader fast scan
  if (json && Array.isArray(json.elements) && json.elements.length < 5) {
    const broader = await runOverpassRace(buildQuery(Math.min(safeRadius, 2500), false), 6000)
    if (broader && broader.elements.length > json.elements.length) {
      json = broader
    }
  }

  if (!json || !Array.isArray(json.elements)) {
    throw new Error('Máy chủ bản đồ đang bận, thử bấm Quét lại sau vài giây nhé!')
  }

  const seenNames = new Set<string>()
  const exactHousePlaces: FoodPlace[] = []
  const verifiedStreetPlaces: FoodPlace[] = []

  // Clean city/district suffix from areaShortName (removing noisy "Khu phố X")
  const cleanAreaSuffix = cleanGoogleMapsQueryPart(areaShortName)

  for (const el of json.elements) {
    const tags = el.tags || {}
    const name: string | undefined = tags.name?.trim()
    if (!name || name.length < 2) continue

    const normalizedName = name.toLowerCase()
    if (seenNames.has(normalizedName)) continue

    const pLat: number | undefined = el.lat ?? el.center?.lat
    const pLng: number | undefined = el.lon ?? el.center?.lon
    if (typeof pLat !== 'number' || typeof pLng !== 'number') continue

    const houseNumber = (tags['addr:housenumber'] || '').trim()
    const street = (tags['addr:street'] || '').trim()
    const addrFull = (tags['addr:full'] || '').trim()
    const suburb = (tags['addr:suburb'] || tags['addr:quarter'] || '').trim()
    const district = (tags['addr:district'] || tags['addr:city_district'] || '').trim()
    const city = (tags['addr:city'] || '').trim()

    // STRICT ADDRESS CHECK: Delete any place that does NOT have a clear, real street address in OSM!
    const hasExactHouseAndStreet =
      (houseNumber.length > 0 && street.length > 0) ||
      (addrFull.length >= 6 && /\d/.test(addrFull))
    const hasExplicitStreet = street.length > 0 || addrFull.length >= 6

    if (!hasExactHouseAndStreet && !hasExplicitStreet) {
      // Drop vague/unverified pins without real street addresses!
      continue
    }

    seenNames.add(normalizedName)

    const streetLine = [houseNumber, street].filter(Boolean).join(' ').trim()
    const fullAddrParts = [streetLine, suburb, district, city].filter(Boolean)
    let address = fullAddrParts.length > 0 ? fullAddrParts.join(', ') : addrFull

    // Append city/area if address only has house+street so Google Maps finds the exact city
    const areaCity = cleanAreaSuffix.split(',').pop()?.trim() || ''
    if (areaCity && !address.toLowerCase().includes(areaCity.toLowerCase())) {
      address = `${address}, ${areaCity}`
    }

    const amenity = tags.amenity || ''
    const shop = tags.shop || ''
    const isStreetFood = detectStreetFood(name, amenity, shop, tags)
    const classified = classifyOsmPlace(name, amenity, shop, tags.cuisine || '', isStreetFood)
    const distanceKm = calculateDistanceKm(lat, lng, pLat, pLng)
    const websiteUrl: string | undefined =
      tags.website || tags['contact:website'] || tags.url || tags['contact:facebook']

    const item: FoodPlace = {
      id: `osm-${el.type}-${el.id}`,
      name,
      dishType: classified.dishType,
      category: classified.category,
      address,
      area: cleanAreaSuffix || areaShortName,
      lat: pLat,
      lng: pLng,
      distanceKm,
      priceLevel: classified.priceLevel,
      temp: classified.temp,
      hunger: classified.hunger,
      vibeTags: classified.vibeTags,
      emoji: classified.emoji,
      accentColor: classified.accentColor,
      source: 'map',
      isStreetFood,
      openingHours: tags.opening_hours,
      websiteUrl,
    }

    if (hasExactHouseAndStreet) {
      exactHousePlaces.push(item)
    } else {
      verifiedStreetPlaces.push(item)
    }
  }

  // Prefer places with exact house number + street; include explicit-street places only when needed
  const combined =
    exactHousePlaces.length >= 12
      ? exactHousePlaces
      : [...exactHousePlaces, ...verifiedStreetPlaces]

  combined.sort((a, b) => {
    const aHasNum = /^\d/.test(a.address) ? 1 : 0
    const bHasNum = /^\d/.test(b.address) ? 1 : 0
    if (aHasNum !== bHasNum) return bHasNum - aHasNum
    const aIsFood = a.category !== 'cafe' ? 1 : 0
    const bIsFood = b.category !== 'cafe' ? 1 : 0
    if (aIsFood !== bIsFood) return bIsFood - aIsFood
    return (a.distanceKm ?? 99) - (b.distanceKm ?? 99)
  })

  const balanced: FoodPlace[] = []
  let cafeCount = 0
  for (const p of combined) {
    if (p.category === 'cafe') {
      if (cafeCount >= 18) continue
      cafeCount++
    }
    balanced.push(p)
    if (balanced.length >= 110) break
  }

  if (balanced.length > 0) {
    setCachedPlaces(lat, lng, safeRadius, balanced)
  }

  return balanced
}
