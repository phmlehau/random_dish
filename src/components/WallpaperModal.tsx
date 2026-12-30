import React, { useEffect, useRef, useState } from 'react'
import {
  Ban,
  Bell,
  BellRing,
  Download,
  Heart,
  ImagePlus,
  Palette,
  Plus,
  RotateCcw,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Type,
  X,
} from 'lucide-react'
import { DISLIKE_PRESETS } from '../services/coupleSyncService'
import {
  enablePhoneNotifications,
  getNotificationPermissionState,
  isRemotePushConfigured,
  PushConfig,
  sendRemotePushToFriend,
  showLocalPhoneNotification,
} from '../services/pushService'

export interface WallpaperConfig {
  imageUrl: string | null
  opacity: number
  blur: number
  cardOpacity: number
  cardBlur: number
  textColor: string
  textBoldness: number
  fitMode: 'contain' | 'cover' // 'contain' = hiện trọn ảnh không cắt zoom, 'cover' = phủ kín màn hình
  zoom: number // 0.7 to 1.6
  posX: number // 0 to 100 (%)
  posY: number // 0 to 100 (%)
}

interface WallpaperModalProps {
  isOpen: boolean
  initialSection?: 'appearance' | 'general'
  config: WallpaperConfig
  myCode: string
  pushConfig: PushConfig
  avoidRecentEnabled: boolean
  includeFavoritesInPool: boolean
  maxVetoes: number
  vetoesUsed: number
  hiddenCount: number
  canInstallPwa: boolean
  anniversaryDate: string
  dislikedPresetIds: string[]
  customDislikes: string[]
  onSavePushConfig: (next: PushConfig) => Promise<void>
  onShowToast: (msg: string) => void
  onChangeAnniversaryDate: (date: string) => void
  onToggleDislikePreset: (id: string) => void
  onAddCustomDislike: (kw: string) => void
  onRemoveCustomDislike: (kw: string) => void
  onInstallPwa: () => void
  onClose: () => void
  onChange: (next: WallpaperConfig) => void
  onToggleAvoidRecent: (val: boolean) => void
  onToggleIncludeFavorites: (val: boolean) => void
  onChangeMaxVetoes: (val: number) => void
  onResetSessionVetoes: () => void
  onRestoreHiddenPlaces: () => void
}

const TEXT_COLOR_PRESETS = [
  { label: 'Trắng ngọc', hex: '#FAF5FF', ring: 'border-purple-200' },
  { label: 'Hồng phấn', hex: '#FFD1E6', ring: 'border-pink-300' },
  { label: 'Vàng kem', hex: '#FEF08A', ring: 'border-amber-300' },
  { label: 'Xanh băng', hex: '#BAE6FD', ring: 'border-sky-300' },
  { label: 'Đen huyền', hex: '#140B1C', ring: 'border-neutral-400' },
  { label: 'Đỏ rượu', hex: '#4C0519', ring: 'border-rose-400' },
]

const BOLDNESS_LABELS: Record<number, string> = {
  1: 'Mảnh nhẹ',
  2: 'Chuẩn rõ',
  3: 'Đậm nét',
  4: 'Siêu đậm + Viền nổi',
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return true
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.45
}

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  isOpen,
  initialSection = 'appearance',
  config,
  myCode,
  pushConfig,
  avoidRecentEnabled,
  includeFavoritesInPool,
  maxVetoes,
  vetoesUsed,
  hiddenCount,
  canInstallPwa,
  anniversaryDate,
  dislikedPresetIds,
  customDislikes,
  onSavePushConfig,
  onShowToast,
  onChangeAnniversaryDate,
  onToggleDislikePreset,
  onAddCustomDislike,
  onRemoveCustomDislike,
  onInstallPwa,
  onClose,
  onChange,
  onToggleAvoidRecent,
  onToggleIncludeFavorites,
  onChangeMaxVetoes,
  onResetSessionVetoes,
  onRestoreHiddenPlaces,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [section, setSection] = useState<'appearance' | 'general'>(initialSection)
  const [dislikeInput, setDislikeInput] = useState('')
  const [oneSignalDraft, setOneSignalDraft] = useState(pushConfig.oneSignalAppId)
  const [workerDraft, setWorkerDraft] = useState(pushConfig.pushWorkerUrl)
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  )
  const [savingPush, setSavingPush] = useState(false)
  const [testingPush, setTestingPush] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setSection(initialSection)
      setOneSignalDraft(pushConfig.oneSignalAppId)
      setWorkerDraft(pushConfig.pushWorkerUrl)
      setNotifPerm(getNotificationPermissionState())
    }
  }, [isOpen, initialSection, pushConfig.oneSignalAppId, pushConfig.pushWorkerUrl])

  if (!isOpen) return null

  const cardOpacity = typeof config.cardOpacity === 'number' ? config.cardOpacity : 0.34
  const cardBlur = typeof config.cardBlur === 'number' ? config.cardBlur : 0
  const textColor = config.textColor || '#FAF5FF'
  const textBoldness = typeof config.textBoldness === 'number' ? config.textBoldness : 2
  const fitMode = config.fitMode || 'contain'
  const zoom = typeof config.zoom === 'number' ? config.zoom : 1
  const posX = typeof config.posX === 'number' ? config.posX : 50
  const posY = typeof config.posY === 'number' ? config.posY : 50
  const cardTransparencyPct = Math.round((1 - cardOpacity) * 100)
  const lightText = isLightHexColor(textColor)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : null
      if (!rawDataUrl) return

      // Auto-compress large phone camera photos (4-10MB -> ~140KB max 1280px) for buttery 60fps mobile rendering
      const img = new Image()
      img.onload = () => {
        try {
          const maxDim = 1600
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
          const w = Math.max(1, Math.round(img.width * scale))
          const h = Math.max(1, Math.round(img.height * scale))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.imageSmoothingEnabled = true
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(img, 0, 0, w, h)
            const compressed = canvas.toDataURL('image/jpeg', 0.92)
            onChange({ ...config, imageUrl: compressed })
            return
          }
        } catch {
          // fallback to raw
        }
        onChange({ ...config, imageUrl: rawDataUrl })
      }
      img.onerror = () => onChange({ ...config, imageUrl: rawDataUrl })
      img.src = rawDataUrl
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-end sm:justify-center bg-black/50 p-0 sm:p-4">
      <div className="w-full max-w-[440px] max-h-[92vh] bg-[#140B22]/94 backdrop-blur-md border border-purple-300/25 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-pop-in">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-purple-300/15 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-extrabold text-[#FAF5FF] flex items-center gap-2">
              <Settings className="w-4 h-4 text-rose-400" />
              Cài Đặt
            </h2>
            <p className="text-xs text-[#DFCEF0] mt-0.5">
              Tùy chỉnh ảnh nền, độ trong thẻ, màu chữ & luật chơi
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#E9D5FF] flex items-center justify-center cursor-pointer"
            aria-label="Đóng cài đặt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs inside Settings */}
        <div className="px-5 pt-3 shrink-0">
          <div className="bg-black/30 p-1 rounded-2xl border border-purple-300/15 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setSection('appearance')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                section === 'appearance'
                  ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-xs'
                  : 'text-[#C9B9DB] hover:bg-white/8'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Giao diện & Ảnh nền
            </button>
            <button
              type="button"
              onClick={() => setSection('general')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                section === 'general'
                  ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-xs'
                  : 'text-[#C9B9DB] hover:bg-white/8'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Luật chơi & Dữ liệu
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {section === 'appearance' ? (
            <>
              {/* Live Phone-Ratio Preview */}
              <div className="relative h-44 rounded-2xl overflow-hidden border border-purple-300/25 bg-[#120A1E] flex items-center justify-center">
                {config.imageUrl ? (
                  <>
                    {fitMode === 'contain' && (
                      <img
                        src={config.imageUrl}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-45"
                      />
                    )}
                    <img
                      src={config.imageUrl}
                      alt="Ảnh nền"
                      className={`relative w-full h-full transition-all duration-150 ${
                        fitMode === 'contain' ? 'object-contain' : 'object-cover'
                      }`}
                      style={{
                        opacity: config.opacity,
                        filter: config.blur > 0 ? `blur(${config.blur}px)` : 'none',
                        objectPosition: `${posX}% ${posY}%`,
                        transform: `scale(${zoom})`,
                      }}
                    />
                  </>
                ) : (
                  <div className="text-xs font-bold text-[#BBA8D1]">🌙 Nền Đêm Ma Mị mặc định</div>
                )}
                <div
                  className="absolute inset-x-3 bottom-2.5 px-3 py-2 rounded-xl border border-purple-200/30 flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: `rgba(15, 9, 25, ${cardOpacity})`,
                    backdropFilter: cardBlur > 0 ? `blur(${cardBlur}px)` : 'none',
                    color: textColor,
                    fontWeight:
                      textBoldness === 1
                        ? 500
                        : textBoldness === 2
                          ? 600
                          : textBoldness === 3
                            ? 700
                            : 800,
                    textShadow: lightText
                      ? `0 1px ${4 + textBoldness * 3}px rgba(0,0,0,0.95)`
                      : `0 1px ${4 + textBoldness * 3}px rgba(255,255,255,0.95)`,
                  }}
                >
                  <span className="text-xs truncate">🐾 Phở Bò · 228 Xuân Diệu</span>
                  <span className="text-[11px] shrink-0">Trong {cardTransparencyPct}%</span>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="flex gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-rose-500/25 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  Chọn ảnh nền từ máy
                </button>
                {config.imageUrl && (
                  <button
                    onClick={() => onChange({ ...config, imageUrl: null })}
                    className="px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-[#E9D5FF] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Gỡ ảnh
                  </button>
                )}
              </div>

              {/* WALLPAPER FIT / ZOOM / PAN CONTROLS (Mobile Friendly!) */}
              {config.imageUrl && (
                <div className="space-y-3 bg-black/30 p-3.5 rounded-2xl border border-purple-300/20">
                  <div className="text-xs font-extrabold text-[#FAF5FF]">
                    📱 Canh khung ảnh cho điện thoại (chống bị phóng to)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChange({ ...config, fitMode: 'contain', zoom: 1, posX: 50, posY: 50 })}
                      className={`py-2 px-2 rounded-xl border text-[11px] font-extrabold transition cursor-pointer ${
                        fitMode === 'contain'
                          ? 'bg-pink-500/30 border-pink-300 text-white'
                          : 'bg-white/6 border-white/15 text-[#D8C5EC]'
                      }`}
                    >
                      🖼️ Hiện trọn ảnh (không cắt)
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ ...config, fitMode: 'cover', zoom: 1 })}
                      className={`py-2 px-2 rounded-xl border text-[11px] font-extrabold transition cursor-pointer ${
                        fitMode === 'cover'
                          ? 'bg-pink-500/30 border-pink-300 text-white'
                          : 'bg-white/6 border-white/15 text-[#D8C5EC]'
                      }`}
                    >
                      📱 Phủ kín màn hình
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-[#E9D5FF]">
                      <span>🔍 Thu phóng ảnh</span>
                      <span className="text-pink-300">{Math.round(zoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.6}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => onChange({ ...config, zoom: parseFloat(e.target.value) })}
                      className="w-full accent-pink-400 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-[#E9D5FF]">
                        <span>↔ Trái / Phải</span>
                        <span className="text-sky-300">{posX}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={posX}
                        onChange={(e) => onChange({ ...config, posX: Number(e.target.value) })}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-[#E9D5FF]">
                        <span>↕ Lên / Xuống</span>
                        <span className="text-sky-300">{posY}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={posY}
                        onChange={(e) => onChange({ ...config, posY: Number(e.target.value) })}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TEXT COLOR & BOLDNESS */}
              <div className="space-y-3 bg-black/30 p-3.5 rounded-2xl border border-purple-300/20">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-pink-300" />
                    Màu chữ cho hợp với ảnh nền
                  </span>
                  <label className="text-[11px] font-bold text-pink-300 flex items-center gap-1.5 cursor-pointer">
                    <span>Tự chọn:</span>
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => onChange({ ...config, textColor: e.target.value })}
                      className="w-6 h-6 rounded-md border border-white/30 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {TEXT_COLOR_PRESETS.map((swatch) => {
                    const active = textColor.toLowerCase() === swatch.hex.toLowerCase()
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => onChange({ ...config, textColor: swatch.hex })}
                        className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                          active
                            ? 'bg-pink-500/25 border-pink-300 text-white shadow-xs'
                            : 'bg-white/6 border-white/15 text-[#D8C5EC] hover:bg-white/12'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border ${swatch.ring} shrink-0`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="truncate">{swatch.label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-xs font-extrabold text-[#FAF5FF]">
                    <span className="flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5 text-amber-300" />
                      Độ đậm & độ nổi của chữ
                    </span>
                    <span className="text-amber-300">
                      {BOLDNESS_LABELS[textBoldness] || 'Chuẩn rõ'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    step={1}
                    value={textBoldness}
                    onChange={(e) => onChange({ ...config, textBoldness: Number(e.target.value) })}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#C4B4D6]">
                    <span>Mảnh nhẹ</span>
                    <span>Chuẩn</span>
                    <span>Đậm</span>
                    <span>Siêu nổi</span>
                  </div>
                </div>
              </div>

              {/* CARD TRANSPARENCY & BLUR */}
              <div className="space-y-3 bg-black/30 p-3.5 rounded-2xl border border-purple-300/20">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-extrabold text-[#FAF5FF]">
                    <span>💎 Độ trong suốt các thẻ & khung</span>
                    <span className="text-pink-300">{cardTransparencyPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.82}
                    step={0.03}
                    value={0.87 - cardOpacity}
                    onChange={(e) => {
                      const inverted = Math.round((0.87 - parseFloat(e.target.value)) * 100) / 100
                      onChange({
                        ...config,
                        cardOpacity: Math.min(0.82, Math.max(0.05, inverted)),
                      })
                    }}
                    className="w-full accent-pink-400 cursor-pointer"
                  />
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[
                      { label: '✨ Siêu trong nét', val: 0.14, cBlur: 0 },
                      { label: '🌙 Cân bằng nét', val: 0.34, cBlur: 0 },
                      { label: '🌫️ Kính mờ nhẹ', val: 0.42, cBlur: 6 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...config,
                            cardOpacity: preset.val,
                            cardBlur: preset.cBlur,
                            blur: 0,
                          })
                        }
                        className={`py-1.5 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${
                          Math.abs(cardOpacity - preset.val) < 0.06 && cardBlur === preset.cBlur
                            ? 'bg-pink-500/30 border-pink-300 text-white'
                            : 'bg-white/8 border-white/15 text-[#D8C5EC] hover:bg-white/15'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-[#E9D5FF]">
                    <span>🫧 Độ mờ kính khung thẻ (0px = nét căng)</span>
                    <span className="text-sky-300">{cardBlur} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    step={1}
                    value={cardBlur}
                    onChange={(e) => onChange({ ...config, cardBlur: parseFloat(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-[#E9D5FF]">
                    <span>Độ sáng rõ ảnh nền</span>
                    <span className="text-rose-300">{Math.round(config.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={1}
                    step={0.05}
                    value={config.opacity}
                    onChange={(e) => onChange({ ...config, opacity: parseFloat(e.target.value) })}
                    className="w-full accent-rose-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-[#E9D5FF]">
                    <span>Độ mờ sương ảnh nền (Blur)</span>
                    <span className="text-purple-300">{config.blur} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    value={config.blur}
                    onChange={(e) => onChange({ ...config, blur: parseFloat(e.target.value) })}
                    className="w-full accent-purple-500 cursor-pointer"
                  />
                </div>
              </div>
            </>
          ) : (
            /* GENERAL & RULES SECTION */
            <div className="space-y-3">
              {/* Install PWA App Card */}
              <div className="bg-gradient-to-r from-rose-500/20 to-purple-600/20 rounded-2xl border border-rose-300/35 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-rose-300" />
                      Cài app về màn hình chính điện thoại
                    </div>
                    <div className="text-[11px] text-[#DFCEF0] mt-0.5 leading-snug">
                      {canInstallPwa
                        ? 'Bấm nút dưới để cài thẳng icon mèo ra màn hình chính!'
                        : 'iPhone (Safari): bấm Chia sẻ ⬆️ → "Thêm vào MH chính". Android (Chrome): bấm ⋮ → "Cài đặt ứng dụng".'}
                    </div>
                  </div>
                </div>
                {canInstallPwa && (
                  <button
                    type="button"
                    onClick={onInstallPwa}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Cài đặt ứng dụng ngay
                  </button>
                )}
              </div>

              {/* Phone Push Notification Settings (OneSignal + Cloudflare Worker) */}
              <div className="bg-black/30 rounded-2xl border border-emerald-400/30 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                    {notifPerm === 'granted' ? (
                      <BellRing className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Bell className="w-3.5 h-3.5 text-rose-400" />
                    )}
                    Thông báo đẩy điện thoại (kể cả tắt app)
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      notifPerm === 'granted' && isRemotePushConfigured(pushConfig)
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                        : notifPerm === 'granted'
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                          : 'bg-white/10 text-[#C4B4D6]'
                    }`}
                  >
                    {notifPerm === 'granted' && isRemotePushConfigured(pushConfig)
                      ? 'Push 24/7'
                      : notifPerm === 'granted'
                        ? 'Trong app'
                        : 'Chưa bật'}
                  </span>
                </div>

                <p className="text-[11px] text-[#DFCEF0] leading-snug">
                  Bấm <b>Bật quyền thông báo</b> trên cả 2 máy. Dán thêm <b>OneSignal App ID</b> &amp;{' '}
                  <b>Link Cloudflare Worker</b> 1 lần (tự đồng bộ sang máy người yêu) để nhận thông báo như Zalo kể cả lúc khóa máy!
                </p>

                <button
                  type="button"
                  onClick={async () => {
                    const res = await enablePhoneNotifications(myCode, {
                      oneSignalAppId: oneSignalDraft.trim(),
                      pushWorkerUrl: workerDraft.trim(),
                    })
                    setNotifPerm(res.permission)
                    onShowToast(res.message)
                  }}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  {notifPerm === 'granted'
                    ? `Đã bật quyền thông báo (Mã: ${myCode})`
                    : 'Bật quyền thông báo trên máy này'}
                </button>

                <div className="space-y-1.5 pt-1">
                  <input
                    type="text"
                    value={oneSignalDraft}
                    onChange={(e) => setOneSignalDraft(e.target.value)}
                    placeholder="OneSignal App ID (VD: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)"
                    className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-black/45 border border-purple-300/25 rounded-xl text-white placeholder:text-[#8E7CA8] focus:outline-none focus:border-emerald-400"
                  />
                  <input
                    type="url"
                    value={workerDraft}
                    onChange={(e) => setWorkerDraft(e.target.value)}
                    placeholder="Link Cloudflare Worker (VD: https://chon-mon-push.ten.workers.dev)"
                    className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-black/45 border border-purple-300/25 rounded-xl text-white placeholder:text-[#8E7CA8] focus:outline-none focus:border-emerald-400"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={savingPush}
                      onClick={async () => {
                        setSavingPush(true)
                        try {
                          await onSavePushConfig({
                            oneSignalAppId: oneSignalDraft.trim(),
                            pushWorkerUrl: workerDraft.trim(),
                          })
                          onShowToast('✅ Đã lưu & đồng bộ cấu hình Push cho cả 2 máy!')
                        } finally {
                          setSavingPush(false)
                        }
                      }}
                      className="flex-1 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {savingPush ? 'Đang lưu...' : 'Lưu & Đồng bộ 2 máy'}
                    </button>
                    <button
                      type="button"
                      disabled={testingPush}
                      onClick={async () => {
                        setTestingPush(true)
                        try {
                          if (workerDraft.trim() && oneSignalDraft.trim()) {
                            const r = await sendRemotePushToFriend({
                              toCode: myCode,
                              title: '🐾 Test Push thành công!',
                              body: 'Thông báo đẩy từ Chọn món ăn nào đã chạy ngon lành~ 🍜',
                            })
                            if (r.ok) {
                              onShowToast('🚀 Đã gửi thử Push qua OneSignal! Kiểm tra thanh thông báo nhé!')
                            } else {
                              onShowToast(`⚠️ Chưa gửi được Push: ${r.error || 'Kiểm tra lại Worker'}`)
                            }
                          } else {
                            await showLocalPhoneNotification({
                              title: '🐾 Test thông báo thành công!',
                              body: 'Chuông & banner thông báo điện thoại đã sẵn sàng~ 🍜',
                              tag: 'test-local',
                            })
                            onShowToast('🔔 Đã bắn thử thông báo cục bộ lên máy!')
                          }
                        } finally {
                          setTestingPush(false)
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      Test
                    </button>
                  </div>
                </div>
              </div>

              {/* Love Day Counter (Anniversary Date) — Ngày / Tháng / Năm */}
              <div className="bg-black/30 rounded-2xl border border-pink-300/25 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                    Đếm ngày yêu nhau (Ngày / Tháng / Năm)
                  </div>
                  {anniversaryDate && (
                    <button
                      type="button"
                      onClick={() => onChangeAnniversaryDate('')}
                      className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] text-rose-200 font-bold cursor-pointer"
                    >
                      Xóa
                    </button>
                  )}
                </div>
                {(() => {
                  const now = new Date()
                  const currentYear = now.getFullYear()
                  const parts = anniversaryDate ? anniversaryDate.split('-').map(Number) : []
                  const selYear = parts.length === 3 && !Number.isNaN(parts[0]) ? parts[0] : ''
                  const selMonth = parts.length === 3 && !Number.isNaN(parts[1]) ? parts[1] : ''
                  const selDay = parts.length === 3 && !Number.isNaN(parts[2]) ? parts[2] : ''

                  const activeYear = typeof selYear === 'number' ? selYear : currentYear
                  const activeMonth = typeof selMonth === 'number' ? selMonth : now.getMonth() + 1
                  const maxDays = new Date(activeYear, activeMonth, 0).getDate()

                  const updateParts = (nextDay: number, nextMonth: number, nextYear: number) => {
                    const maxD = new Date(nextYear, nextMonth, 0).getDate()
                    const clampedD = Math.min(nextDay, maxD)
                    const yyyy = String(nextYear).padStart(4, '0')
                    const mm = String(nextMonth).padStart(2, '0')
                    const dd = String(clampedD).padStart(2, '0')
                    onChangeAnniversaryDate(`${yyyy}-${mm}-${dd}`)
                  }

                  const years = Array.from({ length: currentYear - 1999 }, (_, i) => currentYear - i)
                  const months = Array.from({ length: 12 }, (_, i) => i + 1)
                  const days = Array.from({ length: maxDays }, (_, i) => i + 1)

                  return (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-[#C4B4D6] mb-1">
                            Ngày
                          </label>
                          <select
                            value={selDay}
                            onChange={(e) => {
                              const d = Number(e.target.value)
                              if (!d) return
                              updateParts(d, activeMonth, activeYear)
                            }}
                            className="w-full px-2.5 py-2 text-xs font-bold bg-black/55 border border-purple-300/25 rounded-xl text-white focus:outline-none focus:border-rose-400 cursor-pointer"
                          >
                            <option value="" className="bg-[#180E29]">
                              -- Ngày --
                            </option>
                            {days.map((d) => (
                              <option key={d} value={d} className="bg-[#180E29]">
                                {String(d).padStart(2, '0')}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-[#C4B4D6] mb-1">
                            Tháng
                          </label>
                          <select
                            value={selMonth}
                            onChange={(e) => {
                              const m = Number(e.target.value)
                              if (!m) return
                              updateParts(
                                typeof selDay === 'number' ? selDay : now.getDate(),
                                m,
                                activeYear
                              )
                            }}
                            className="w-full px-2.5 py-2 text-xs font-bold bg-black/55 border border-purple-300/25 rounded-xl text-white focus:outline-none focus:border-rose-400 cursor-pointer"
                          >
                            <option value="" className="bg-[#180E29]">
                              -- Tháng --
                            </option>
                            {months.map((m) => (
                              <option key={m} value={m} className="bg-[#180E29]">
                                Tháng {String(m).padStart(2, '0')}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-[#C4B4D6] mb-1">
                            Năm
                          </label>
                          <select
                            value={selYear}
                            onChange={(e) => {
                              const y = Number(e.target.value)
                              if (!y) return
                              updateParts(
                                typeof selDay === 'number' ? selDay : now.getDate(),
                                activeMonth,
                                y
                              )
                            }}
                            className="w-full px-2.5 py-2 text-xs font-bold bg-black/55 border border-purple-300/25 rounded-xl text-white focus:outline-none focus:border-rose-400 cursor-pointer"
                          >
                            <option value="" className="bg-[#180E29]">
                              -- Năm --
                            </option>
                            {years.map((y) => (
                              <option key={y} value={y} className="bg-[#180E29]">
                                {y}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {typeof selDay === 'number' &&
                        typeof selMonth === 'number' &&
                        typeof selYear === 'number' && (
                          <div className="text-[11px] font-bold text-pink-200 bg-rose-500/15 border border-rose-300/25 rounded-xl px-3 py-1.5 flex items-center justify-between">
                            <span>
                              💕 Ngày bắt đầu: {String(selDay).padStart(2, '0')}/
                              {String(selMonth).padStart(2, '0')}/{selYear}
                            </span>
                            <span className="text-[10px] text-rose-200/80">Đồng bộ 2 máy</span>
                          </div>
                        )}
                    </>
                  )
                })()}
              </div>

              {/* Girlfriend Dislikes / Allergies Blacklist */}
              <div className="bg-black/30 rounded-2xl border border-purple-300/20 p-3.5 space-y-2.5">
                <div>
                  <div className="text-xs font-extrabold text-[#FAF5FF] flex items-center gap-1.5">
                    <Ban className="w-3.5 h-3.5 text-rose-400" />
                    Sổ Đen — Món không ăn được (tự động né vĩnh viễn)
                  </div>
                  <div className="text-[11px] text-[#C4B4D6] mt-0.5">
                    Tick những món dị ứng / bạn gái ghét để app tự loại khỏi Quẹt & Vòng Quay
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DISLIKE_PRESETS.map((preset) => {
                    const active = dislikedPresetIds.includes(preset.id)
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onToggleDislikePreset(preset.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-rose-500/30 border-rose-400 text-rose-100 line-through'
                            : 'bg-white/6 border-white/15 text-[#D8C5EC] hover:bg-white/12'
                        }`}
                      >
                        {preset.emoji} {preset.label}
                      </button>
                    )
                  })}
                  {customDislikes.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => onRemoveCustomDislike(kw)}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-rose-500/30 border border-rose-400 text-rose-100 flex items-center gap-1 cursor-pointer"
                    >
                      <span className="line-through">{kw}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!dislikeInput.trim()) return
                    onAddCustomDislike(dislikeInput.trim())
                    setDislikeInput('')
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={dislikeInput}
                    onChange={(e) => setDislikeInput(e.target.value)}
                    placeholder="Thêm từ khóa ghét (VD: bún mắm, vịt lộn)..."
                    className="flex-1 px-2.5 py-1.5 text-xs bg-black/40 border border-purple-300/20 rounded-xl text-white placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Né
                  </button>
                </form>
              </div>

              {/* Toggle Anti-repeat */}
              <div className="bg-black/30 rounded-2xl border border-purple-300/20 p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-[#FAF5FF]">
                    Chống lặp món đã ăn (3 ngày gần đây)
                  </div>
                  <div className="text-[11px] text-[#C4B4D6]">
                    Tự tạm ẩn quán mới đi ăn để đỡ ngán
                  </div>
                </div>
                <button
                  onClick={() => onToggleAvoidRecent(!avoidRecentEnabled)}
                  className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                    avoidRecentEnabled ? 'bg-emerald-500' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      avoidRecentEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Toggle Favorites in Pool */}
              <div className="bg-black/30 rounded-2xl border border-purple-300/20 p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-[#FAF5FF]">
                    Trộn Quán Tủ vào Quẹt & Vòng Quay
                  </div>
                  <div className="text-[11px] text-[#C4B4D6]">
                    Đưa quán ruột của 2 đứa vào danh sách chọn
                  </div>
                </div>
                <button
                  onClick={() => onToggleIncludeFavorites(!includeFavoritesInPool)}
                  className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                    includeFavoritesInPool ? 'bg-rose-500' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      includeFavoritesInPool ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Red Card Rules */}
              <div className="bg-black/30 rounded-2xl border border-purple-300/20 p-3.5 space-y-3">
                <div>
                  <div className="text-xs font-extrabold text-[#FAF5FF]">
                    🟥 Số Thẻ Đỏ tối đa mỗi buổi đi ăn
                  </div>
                  <div className="text-[11px] text-[#C4B4D6] mt-0.5">
                    Đã dùng <b className="text-rose-300">{vetoesUsed}</b> / <b>{maxVetoes}</b> Thẻ Đỏ
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((num) => (
                    <button
                      key={num}
                      onClick={() => onChangeMaxVetoes(num)}
                      className={`py-2 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                        maxVetoes === num
                          ? 'bg-gradient-to-r from-rose-500 to-rose-700 text-white border-rose-300/50'
                          : 'bg-white/6 text-[#C4B4D6] border-purple-300/15'
                      }`}
                    >
                      {num} Thẻ
                    </button>
                  ))}
                </div>
                <button
                  onClick={onResetSessionVetoes}
                  className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Nạp lại Thẻ Đỏ buổi mới
                </button>
              </div>

              {/* Restore deleted places */}
              {hiddenCount > 0 && (
                <div className="bg-black/30 rounded-2xl border border-purple-300/20 p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-[#FAF5FF]">
                      Quán đã xóa / ẩn ({hiddenCount} quán)
                    </div>
                    <div className="text-[11px] text-[#C4B4D6]">
                      Khôi phục lại các quán bạn từng bấm xóa
                    </div>
                  </div>
                  <button
                    onClick={onRestoreHiddenPlaces}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer shrink-0"
                  >
                    Khôi phục
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-purple-300/15 bg-black/30 flex gap-2 shrink-0">
          {section === 'appearance' && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...config,
                  textColor: '#FAF5FF',
                  textBoldness: 2,
                  cardOpacity: 0.34,
                  cardBlur: 0,
                  blur: 0,
                  opacity: 0.85,
                  fitMode: 'contain',
                  zoom: 1,
                  posX: 50,
                  posY: 50,
                })
              }
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#D8C5EC] text-xs font-bold cursor-pointer"
            >
              Mặc định
            </button>
          )}
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white font-extrabold text-xs cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  )
}
