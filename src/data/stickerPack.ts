import { WeatherCondition } from '../services/weatherService'

const BASE = import.meta.env.BASE_URL || '/'

export function resolveStickerUrl(url?: string): string {
  if (!url) return `${BASE}stickers/cat-couple.png`
  if (url.startsWith('http') || url.startsWith('data:')) return url
  if (url.startsWith('/stickers/')) return `${BASE}${url.slice(1)}`
  if (url.startsWith('stickers/')) return `${BASE}${url}`
  return url
}

export const STICKERS = {
  couple: `${BASE}stickers/cat-couple.png`,
  blush: `${BASE}stickers/cat-blush.png`,
  eating: `${BASE}stickers/cat-eating.svg`,
  hungry: `${BASE}stickers/cat-hungry.svg`,
  pout: `${BASE}stickers/cat-pout.svg`,
  boba: `${BASE}stickers/cat-boba.svg`,
  rain: `${BASE}stickers/cat-rain.svg`,
  party: `${BASE}stickers/cat-party.svg`,
  sleepy: `${BASE}stickers/cat-sleepy.svg`,
  loveEyes: `${BASE}stickers/cat-love-eyes.svg`,
  pizza: `${BASE}stickers/cat-pizza.svg`,
  icecream: `${BASE}stickers/cat-icecream.svg`,
  shyPeek: `${BASE}stickers/cat-shy-peek.svg`,
  scooter: `${BASE}stickers/cat-scooter.svg`,
} as const

export const ALL_CARD_STICKERS: string[] = [
  STICKERS.couple,
  STICKERS.blush,
  STICKERS.eating,
  STICKERS.hungry,
  STICKERS.boba,
  STICKERS.rain,
  STICKERS.party,
  STICKERS.sleepy,
  STICKERS.loveEyes,
  STICKERS.pizza,
  STICKERS.icecream,
  STICKERS.shyPeek,
  STICKERS.scooter,
  STICKERS.pout,
]

export const HEADER_STICKER_CYCLE = [
  { src: STICKERS.couple, caption: 'Đi ăn cùng nhau cho hết đói nào~ 🐾' },
  { src: STICKERS.hungry, caption: 'Bụng réo rồi nè, chốt món mau đi! 🍴' },
  { src: STICKERS.loveEyes, caption: 'Món nào nhìn cũng ngon hết trơn~ 😍' },
  { src: STICKERS.eating, caption: 'Hôm nay xì xụp món nước nha~ 🍜' },
  { src: STICKERS.pizza, caption: 'Làm miếng pizza phô mai béo ngậy không? 🍕' },
  { src: STICKERS.boba, caption: 'Ăn xong làm ly trà sữa mát lạnh nha~ 🧋' },
  { src: STICKERS.icecream, caption: 'Trời này ăn kem là hết bài! 🍦' },
  { src: STICKERS.scooter, caption: 'Chốt đơn xong là phóng xe đi liền! 🛵' },
  { src: STICKERS.shyPeek, caption: 'Đừng nói "tùy" nữa nha bé ơi~ 😳' },
  { src: STICKERS.blush, caption: 'Hôm nay bé thèm ăn gì nè? 💖' },
  { src: STICKERS.pout, caption: 'Bảo tùy xong chê là rút Thẻ Đỏ đó! 😤' },
  { src: STICKERS.rain, caption: 'Trời mưa ngồi sát nhau ăn lẩu hết sảy~ ☔' },
  { src: STICKERS.sleepy, caption: 'Ăn no căng bụng rồi về ngủ nha~ 💤' },
  { src: STICKERS.party, caption: 'Hú hú! Chốt được món ngon rồi! 🎉' },
]

// Session random offset so stickers randomize freshly every visit!
const SESSION_SEED = Math.floor(Math.random() * 997)

function hashString(str: string): number {
  let h = SESSION_SEED
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

export function getRandomStickerForCard(id: string, salt = 0): string {
  const pool = ALL_CARD_STICKERS
  const idx = (hashString(id) + salt * 7) % pool.length
  return pool[idx]
}

export function pickRandomSticker(): string {
  return ALL_CARD_STICKERS[Math.floor(Math.random() * ALL_CARD_STICKERS.length)]
}

export function getShuffledStickerList(count: number): string[] {
  const result: string[] = []
  while (result.length < count) {
    const batch = [...ALL_CARD_STICKERS].sort(() => Math.random() - 0.5)
    // Avoid duplicate at batch boundary
    if (result.length > 0 && batch[0] === result[result.length - 1] && batch.length > 1) {
      const tmp = batch[0]
      batch[0] = batch[1]
      batch[1] = tmp
    }
    result.push(...batch)
  }
  return result.slice(0, count)
}

export function getStickerForWeather(condition: WeatherCondition): string {
  switch (condition) {
    case 'rainy':
    case 'cool':
      return STICKERS.rain
    case 'sunny_hot':
      return Math.random() > 0.5 ? STICKERS.boba : STICKERS.icecream
    default:
      return STICKERS.hungry
  }
}
