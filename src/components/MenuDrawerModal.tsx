import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  Minus,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { FoodPlace, MenuItem } from '../types'
import {
  buildFoodAppMenuSearchUrl,
  buildGoogleMapsMenuUrl,
  formatVnd,
  getResolvedMenuForPlace,
} from '../data/menuCatalog'
import { buildGoogleMapsSearchUrl } from '../services/mapService'

interface MenuDrawerModalProps {
  place: FoodPlace | null
  customItems: MenuItem[]
  onClose: () => void
  onAddCustomDish: (placeId: string, item: MenuItem) => void
  onRemoveCustomDish: (placeId: string, itemId: string) => void
  onChooseThisPlace?: (place: FoodPlace) => void
}

export const MenuDrawerModal: React.FC<MenuDrawerModalProps> = ({
  place,
  customItems,
  onClose,
  onAddCustomDish,
  onRemoveCustomDish,
  onChooseThisPlace,
}) => {
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [showAddDish, setShowAddDish] = useState(false)
  const [dishName, setDishName] = useState('')
  const [dishPriceK, setDishPriceK] = useState('')

  const resolved = useMemo(() => {
    if (!place) return null
    return getResolvedMenuForPlace(place, customItems)
  }, [place, customItems])

  if (!place || !resolved) return null

  const updateQty = (itemId: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[itemId] || 0) + delta)
      return { ...prev, [itemId]: next }
    })
  }

  const totalItems = Object.values(quantities).reduce((a, b) => a + b, 0)
  const totalVnd = resolved.items.reduce(
    (sum, item) => sum + item.price * (quantities[item.id] || 0),
    0
  )

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!dishName.trim()) return
    const parsedK = Number(dishPriceK.replace(/[^0-9]/g, ''))
    const price = parsedK > 0 ? (parsedK < 1000 ? parsedK * 1000 : parsedK) : 50000
    onAddCustomDish(place.id, {
      id: `custom-dish-${Date.now()}`,
      name: dishName.trim(),
      price,
      tag: 'custom',
      description: 'Món ruột 2 đứa tự lưu',
    })
    setDishName('')
    setDishPriceK('')
    setShowAddDish(false)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-[460px] max-h-[90vh] glass-panel rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden animate-pop-in">
        {/* Header */}
        <div className="px-5 pt-4 pb-3.5 bg-black/35 border-b border-purple-300/15 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <UtensilsCrossed className="w-4 h-4 text-rose-400 shrink-0" />
              <h2 className="text-base font-extrabold text-[#FAF5FF] truncate">
                Menu · {place.name}
              </h2>
            </div>
            <a
              href={buildGoogleMapsSearchUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-[#D8C5EC] hover:text-sky-300 hover:underline flex items-center gap-1 mt-1 truncate"
            >
              <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
              <span className="truncate">{place.address}</span>
              <ExternalLink className="w-2.5 h-2.5 text-sky-300 shrink-0" />
            </a>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 text-[#E9D5FF] hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Đóng menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
          {/* Real Live Menu External Buttons */}
          <div className="bg-black/30 rounded-2xl border border-purple-300/15 p-3 space-y-2">
            <div className="text-[11px] font-extrabold text-[#FAF5FF]">
              📸 Xem ảnh Menu thật & Giá mới nhất của quán:
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={buildGoogleMapsMenuUrl(place)}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/35 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                Ảnh Menu GG Maps
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <a
                href={buildFoodAppMenuSearchUrl(place)}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/35 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                ShopeeFood / Grab
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
            {place.websiteUrl && (
              <a
                href={
                  place.websiteUrl.startsWith('http')
                    ? place.websiteUrl
                    : `https://${place.websiteUrl}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/35 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Globe className="w-3.5 h-3.5" />
                Mở Website / Fanpage chính thức của quán
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="px-1 text-[11px] text-[#B8A8C9] leading-snug">
            <span
              className={`inline-block mr-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                resolved.isCurated
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
              }`}
            >
              {resolved.isCurated ? 'Menu đặc trưng' : 'Menu tham khảo'}
            </span>
            {resolved.subtitle}
          </div>

          {/* Dish List */}
          <div className="space-y-2">
            {resolved.items.map((item) => {
              const qty = quantities[item.id] || 0
              const isCustom = item.tag === 'custom'
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    qty > 0
                      ? 'bg-rose-500/18 border-rose-400/55 shadow-sm'
                      : 'bg-black/30 border-purple-300/15'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-extrabold text-[#FAF5FF]">{item.name}</span>
                      {item.tag === 'best_seller' && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-500/25 text-rose-200 text-[9px] font-extrabold">
                          🔥 Best-seller
                        </span>
                      )}
                      {item.tag === 'must_try' && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[9px] font-extrabold">
                          ⭐ Nên thử
                        </span>
                      )}
                      {isCustom && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 text-emerald-200 text-[9px] font-extrabold">
                          🥀 Món ruột
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-[#B8A8C9] mt-0.5 leading-snug">
                        {item.description}
                      </p>
                    )}
                    <div className="text-xs font-extrabold text-rose-300 mt-1">
                      {formatVnd(item.price)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isCustom && (
                      <button
                        onClick={() => onRemoveCustomDish(place.id, item.id)}
                        className="p-1 text-[#8E7CA8] hover:text-rose-400 cursor-pointer"
                        title="Xóa món tự lưu"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {qty > 0 && (
                      <>
                        <button
                          onClick={() => updateQty(item.id, -1)}
                          className="w-7 h-7 rounded-lg bg-white/10 border border-purple-300/20 text-white flex items-center justify-center hover:border-rose-400 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-extrabold text-white">
                          {qty}
                        </span>
                      </>
                    )}
                    <button
                      onClick={() => updateQty(item.id, 1)}
                      className="w-7 h-7 rounded-lg bg-gradient-to-r from-rose-500 to-purple-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                      title="Chọn món để ước tính tiền"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Add Custom Favorite Dish */}
          <div className="pt-1">
            {!showAddDish ? (
              <button
                onClick={() => setShowAddDish(true)}
                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-purple-300/30 text-xs font-bold text-[#C9B9DB] hover:border-rose-400 hover:text-rose-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Lưu thêm “Món ruột của 2 đứa” tại quán này
              </button>
            ) : (
              <form
                onSubmit={handleAddCustom}
                className="bg-black/35 rounded-2xl border border-purple-300/20 p-3 space-y-2 animate-pop-in"
              >
                <div className="text-[11px] font-extrabold text-rose-300">
                  Lưu món ngon tại {place.name} (lần sau tự hiện)
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    placeholder="Tên món (VD: Bò nướng sốt trứng muối)"
                    className="flex-1 px-3 py-2 text-xs bg-black/40 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
                  />
                  <input
                    type="text"
                    value={dishPriceK}
                    onChange={(e) => setDishPriceK(e.target.value)}
                    placeholder="Giá (k)"
                    className="w-20 px-2.5 py-2 text-xs bg-black/40 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Lưu món
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddDish(false)}
                    className="px-3 py-2 rounded-xl bg-white/10 text-[#C4B4D6] text-xs font-bold cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Sticky Bill Estimator Footer */}
        <div className="p-4 bg-black/40 border-t border-purple-300/15 space-y-2.5">
          {totalItems > 0 ? (
            <div className="flex items-center justify-between bg-amber-500/15 border border-amber-400/35 rounded-2xl px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-300" />
                <div>
                  <div className="text-[11px] font-bold text-amber-200">
                    Tạm tính ({totalItems} món đã chọn)
                  </div>
                  <div className="text-[11px] text-amber-100/80">
                    Chia đôi: ~<b>{formatVnd(Math.round(totalVnd / 2))}</b>/người
                  </div>
                </div>
              </div>
              <div className="text-base font-extrabold text-amber-300">
                {formatVnd(totalVnd)}
              </div>
            </div>
          ) : (
            <div className="text-center text-[11px] text-[#A896C0] flex items-center justify-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-rose-400" />
              Bấm dấu <b>+</b> vào các món để 2 đứa ước tính trước hóa đơn!
            </div>
          )}

          <div className="flex gap-2">
            {onChooseThisPlace && (
              <button
                onClick={() => {
                  onClose()
                  onChooseThisPlace(place)
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Thấy hợp lý — Chốt quán này!
              </button>
            )}
            <button
              onClick={onClose}
              className="px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-xs cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
