import React, { useState } from 'react'
import {
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react'
import {
  CATEGORY_META,
  FoodCategory,
  FoodPlace,
  HistoryEntry,
  PriceLevel,
  TempType,
} from '../types'
import { buildGoogleMapsSearchUrl } from '../services/mapService'
import { getRandomStickerForCard, STICKERS } from '../data/stickerPack'

interface FavoritesHistoryTabProps {
  favorites: FoodPlace[]
  history: HistoryEntry[]
  areaShortName: string
  avoidRecentEnabled: boolean
  includeFavoritesInPool: boolean
  maxVetoes: number
  vetoesUsed: number
  isSyncedCouple: boolean
  onToggleAvoidRecent: (val: boolean) => void
  onToggleIncludeFavorites: (val: boolean) => void
  onAddFavorite: (place: FoodPlace) => void
  onRemoveFavorite: (id: string) => void
  onUpdateDiaryNote: (entryId: string, note: string) => void
  onClearHistory: () => void
  onPickPlace: (place: FoodPlace, mode: 'manual') => void
  onOpenMenu: (place: FoodPlace) => void
  onChangeMaxVetoes: (val: number) => void
  onResetSessionVetoes: () => void
}

export const FavoritesHistoryTab: React.FC<FavoritesHistoryTabProps> = ({
  favorites,
  history,
  areaShortName,
  avoidRecentEnabled,
  includeFavoritesInPool,
  maxVetoes,
  vetoesUsed,
  isSyncedCouple,
  onToggleAvoidRecent,
  onToggleIncludeFavorites,
  onAddFavorite,
  onRemoveFavorite,
  onUpdateDiaryNote,
  onClearHistory,
  onPickPlace,
  onOpenMenu,
  onChangeMaxVetoes,
  onResetSessionVetoes,
}) => {
  const [subTab, setSubTab] = useState<'fav' | 'history' | 'rules'>('fav')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingDiaryId, setEditingDiaryId] = useState<string | null>(null)
  const [diaryDraft, setDiaryDraft] = useState('')

  const [name, setName] = useState('')
  const [dishType, setDishType] = useState('')
  const [address, setAddress] = useState('')
  const [googleMapsUrl, setGoogleMapsUrl] = useState('')
  const [category, setCategory] = useState<FoodCategory>('nuoc')
  const [temp, setTemp] = useState<TempType>('nong')
  const [priceLevel, setPriceLevel] = useState<PriceLevel>(2)

  const handleSubmitFavorite = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    const meta = CATEGORY_META[category]
    const newFav: FoodPlace = {
      id: `fav-${Date.now()}`,
      name: name.trim(),
      dishType: dishType.trim() || meta.label,
      category,
      address: address.trim() || areaShortName,
      area: areaShortName,
      priceLevel,
      temp,
      hunger: category === 'cafe' || category === 'an_vat' ? 'nhe' : 'vua',
      vibeTags: ['Quán tủ của 2 đứa'],
      emoji: meta.emoji,
      accentColor: meta.color,
      source: 'favorite',
      googleMapsUrl: googleMapsUrl.trim() || undefined,
    }

    onAddFavorite(newFav)
    setName('')
    setDishType('')
    setAddress('')
    setGoogleMapsUrl('')
    setShowAddForm(false)
  }

  return (
    <div className="space-y-4">
      {/* Synced with partner badge */}
      {isSyncedCouple && (
        <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold text-center">
          ☁️ Quán Tủ & Nhật Ký Đi Ăn đang tự đồng bộ chung giữa 2 điện thoại
        </div>
      )}

      {/* Sub-tabs */}
      <div className="glass-soft p-1.5 rounded-2xl grid grid-cols-3 gap-1">
        <button
          onClick={() => setSubTab('fav')}
          className={`py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${
            subTab === 'fav'
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-xs'
              : 'text-[#C4B4D6]'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          Quán Tủ ({favorites.length})
        </button>
        <button
          onClick={() => setSubTab('history')}
          className={`py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${
            subTab === 'history'
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-xs'
              : 'text-[#C4B4D6]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Lịch Sử ({history.length})
        </button>
        <button
          onClick={() => setSubTab('rules')}
          className={`py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${
            subTab === 'rules'
              ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-xs'
              : 'text-[#C4B4D6]'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Luật Chơi
        </button>
      </div>

      {/* FAVORITES SUB-TAB */}
      {subTab === 'fav' && (
        <div className="space-y-3">
          <div className="glass-panel rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-[#FAF5FF]">
                Trộn Quán Tủ vào Quẹt & Vòng Quay
              </div>
              <div className="text-[11px] text-[#B8A8C9]">
                Ưu tiên đưa quán quen của 2 đứa lên danh sách chọn
              </div>
            </div>
            <button
              onClick={() => onToggleIncludeFavorites(!includeFavoritesInPool)}
              className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                includeFavoritesInPool ? 'bg-rose-500' : 'bg-white/20'
              }`}
              aria-label="Bật tắt trộn quán tủ"
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  includeFavoritesInPool ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            onClick={() => setShowAddForm((s) => !s)}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-500/25 to-purple-600/25 hover:from-rose-500/35 hover:to-purple-600/35 border border-rose-400/40 text-rose-100 font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showAddForm ? 'Đóng biểu mẫu thêm quán' : 'Thêm Quán Tủ Mới (kèm địa chỉ / link GG Maps)'}
          </button>

          {showAddForm && (
            <form
              onSubmit={handleSubmitFavorite}
              className="glass-panel rounded-3xl p-4 space-y-3 animate-pop-in"
            >
              <div className="text-xs font-extrabold text-rose-300 uppercase">
                Lưu quán tủ mới của 2 đứa
              </div>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tên quán (VD: Phở Thìn, Lẩu Thái TukTuk)..."
                className="w-full px-3.5 py-2.5 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
              />
              <input
                type="text"
                value={dishType}
                onChange={(e) => setDishType(e.target.value)}
                placeholder="Món ruột tại quán (VD: Phở tái lăn nhiều hành)"
                className="w-full px-3.5 py-2.5 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
              />
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Địa chỉ quán (VD: 13 Lò Đúc, Hai Bà Trưng)..."
                className="w-full px-3.5 py-2.5 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
              />
              <input
                type="url"
                value={googleMapsUrl}
                onChange={(e) => setGoogleMapsUrl(e.target.value)}
                placeholder="Link Google Maps (tùy chọn, dán link chia sẻ từ GG Maps)"
                className="w-full px-3.5 py-2.5 text-xs bg-black/35 border border-purple-300/20 rounded-xl text-[#FAF5FF] placeholder:text-[#8E7CA8] focus:outline-none focus:border-rose-400"
              />

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FoodCategory)}
                  className="px-2.5 py-2 text-xs font-semibold bg-[#1A102B] text-[#FAF5FF] border border-purple-300/20 rounded-xl"
                >
                  {(Object.keys(CATEGORY_META) as FoodCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_META[cat].emoji} {CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>

                <select
                  value={temp}
                  onChange={(e) => setTemp(e.target.value as TempType)}
                  className="px-2.5 py-2 text-xs font-semibold bg-[#1A102B] text-[#FAF5FF] border border-purple-300/20 rounded-xl"
                >
                  <option value="nong">🔥 Đồ nóng</option>
                  <option value="mat">🧊 Đồ mát / lạnh</option>
                  <option value="ca_hai">✨ Đều ổn</option>
                </select>

                <select
                  value={priceLevel}
                  onChange={(e) => setPriceLevel(Number(e.target.value) as PriceLevel)}
                  className="px-2.5 py-2 text-xs font-semibold bg-[#1A102B] text-[#FAF5FF] border border-purple-300/20 rounded-xl"
                >
                  <option value={1}>💵 &lt;65k</option>
                  <option value={2}>💳 70-160k</option>
                  <option value={3}>✨ &gt;170k</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-extrabold text-xs transition cursor-pointer"
              >
                Lưu vào Quán Tủ 🥀
              </button>
            </form>
          )}

          {favorites.length === 0 ? (
            <div className="glass-panel rounded-3xl p-6 text-center space-y-2.5">
              <img
                src={STICKERS.couple}
                alt="Mèo cặp đôi"
                className="w-20 h-20 rounded-3xl object-cover bg-white border-2 border-pink-300/75 mx-auto animate-sticker-bob"
              />
              <div className="text-sm font-extrabold text-[#FAF5FF]">
                Chưa có Quán Tủ nào được lưu
              </div>
              <p className="text-xs text-[#DFCEF0]">
                Bấm nút tim khi chốt quán hoặc thêm quán quen của 2 đứa ở trên nhé!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="glass-panel rounded-2xl p-3.5 flex items-start gap-3"
                >
                  <div className="w-12 h-12 rounded-2xl overflow-hidden bg-white border-2 border-pink-200/75 flex items-center justify-center shrink-0">
                    <img
                      src={getRandomStickerForCard(fav.id)}
                      alt="Sticker mèo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-[#FAF5FF] truncate">{fav.name}</div>
                    <div className="text-xs font-semibold text-rose-300 truncate">
                      {fav.dishType}
                    </div>
                    <a
                      href={buildGoogleMapsSearchUrl(fav)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#D8C5EC] hover:text-sky-300 hover:underline flex items-center gap-1 mt-1 truncate"
                    >
                      <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                      <span className="truncate">{fav.address}</span>
                      <ExternalLink className="w-2.5 h-2.5 text-sky-300 shrink-0" />
                    </a>
                    <div className="flex items-center gap-2 mt-2.5">
                      <button
                        onClick={() => onPickPlace(fav, 'manual')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        Chốt ăn
                      </button>
                      <button
                        onClick={() => onOpenMenu(fav)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <UtensilsCrossed className="w-3 h-3" />
                        Menu
                      </button>
                      <a
                        href={buildGoogleMapsSearchUrl(fav)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/35 text-sky-200 text-[11px] font-bold flex items-center gap-1"
                      >
                        Maps <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        onClick={() => onRemoveFavorite(fav.id)}
                        className="ml-auto p-1.5 text-[#8E7CA8] hover:text-rose-400 transition cursor-pointer"
                        title="Xóa khỏi Quán tủ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* HISTORY SUB-TAB */}
      {subTab === 'history' && (
        <div className="space-y-3">
          <div className="glass-panel rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-[#FAF5FF]">
                Chống lặp món đã ăn gần đây (3 ngày)
              </div>
              <div className="text-[11px] text-[#B8A8C9]">
                Tự động tạm ẩn quán vừa đi ăn để 2 đứa đổi vị liên tục
              </div>
            </div>
            <button
              onClick={() => onToggleAvoidRecent(!avoidRecentEnabled)}
              className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                avoidRecentEnabled ? 'bg-emerald-500' : 'bg-white/20'
              }`}
              aria-label="Bật tắt chống lặp món"
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  avoidRecentEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="glass-panel rounded-3xl p-6 text-center space-y-2.5">
              <img
                src={STICKERS.eating}
                alt="Mèo ăn mì cùng nhau"
                className="w-22 h-22 rounded-3xl object-cover bg-white border-2 border-pink-300/75 mx-auto animate-sticker-bob"
              />
              <div className="text-sm font-extrabold text-[#FAF5FF]">Chưa có lịch sử đi ăn</div>
              <p className="text-xs text-[#DFCEF0]">
                Mỗi lần bấm “Chốt đơn! Lên xe đi ăn”, app sẽ ghi lại tại đây để tránh lặp lại món cũ.
              </p>
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  onClick={onClearHistory}
                  className="text-xs font-bold text-rose-300 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa lịch sử
                </button>
              </div>
              <div className="space-y-2.5">
                {history.map((entry) => {
                  const date = new Date(entry.chosenAt)
                  const timeStr = date.toLocaleString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                  return (
                    <div
                      key={entry.id}
                      className="glass-panel rounded-2xl p-3.5 flex items-start gap-3"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/8 border border-purple-300/20 flex items-center justify-center text-xl shrink-0">
                        {entry.place.emoji}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-extrabold text-[#FAF5FF] truncate">
                            {entry.place.name}
                          </div>
                          <span className="text-[10px] font-bold text-[#9F8DB8] shrink-0">
                            {timeStr}
                          </span>
                        </div>
                        <a
                          href={buildGoogleMapsSearchUrl(entry.place)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-[#D8C5EC] hover:text-sky-300 hover:underline truncate mt-0.5 inline-flex items-center gap-1 max-w-full"
                        >
                          <span className="truncate">📍 {entry.place.address}</span>
                          <ExternalLink className="w-2.5 h-2.5 text-sky-300 shrink-0" />
                        </a>
                        <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-[10px] font-bold">
                          <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-200 border border-purple-400/25">
                            {entry.mode === 'swipe'
                              ? 'Quẹt Match'
                              : entry.mode === 'wheel'
                                ? 'Vòng Quay'
                                : entry.mode === 'mood'
                                  ? 'Thời Tiết & Gu'
                                  : 'Quán Tủ'}
                          </span>
                          {entry.paidBy && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-400/25">
                              {entry.paidBy}
                            </span>
                          )}
                          {entry.vetoesUsed > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 border border-rose-400/25">
                              Đã dùng {entry.vetoesUsed} Thẻ Đỏ
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDiaryId(entry.id)
                              setDiaryDraft(entry.diaryNote || '')
                            }}
                            className="ml-auto text-[10px] text-rose-300 hover:underline cursor-pointer"
                          >
                            ✏️ {entry.diaryNote ? 'Sửa nhật ký' : 'Ghi nhật ký'}
                          </button>
                        </div>

                        {entry.diaryNote && editingDiaryId !== entry.id && (
                          <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-black/25 border border-pink-300/20 text-[11px] text-[#FBCFE8] italic">
                            “{entry.diaryNote}”
                          </div>
                        )}

                        {editingDiaryId === entry.id && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault()
                              onUpdateDiaryNote(entry.id, diaryDraft.trim())
                              setEditingDiaryId(null)
                            }}
                            className="mt-2 flex gap-1.5"
                          >
                            <input
                              type="text"
                              value={diaryDraft}
                              onChange={(e) => setDiaryDraft(e.target.value)}
                              placeholder="Cảm nhận bữa hẹn hôm nay..."
                              className="flex-1 px-2.5 py-1.5 text-xs bg-black/40 border border-rose-400/50 rounded-xl text-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="px-2.5 py-1.5 rounded-xl bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Lưu
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* RULES SUB-TAB */}
      {subTab === 'rules' && (
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <img
              src={STICKERS.pout}
              alt="Mèo dỗi rút Thẻ Đỏ"
              className="w-14 h-14 rounded-2xl object-cover bg-white border-2 border-pink-300/80 shrink-0"
            />
            <div>
              <h3 className="text-sm font-extrabold text-[#FAF5FF]">
                Luật Thẻ Đỏ / Đổi Ý (“Chống Gì Cũng Được”)
              </h3>
              <p className="text-xs text-[#C4B4D6] mt-1 leading-relaxed">
                Mỗi buổi hẹn, 2 đứa chỉ có số lượt <b>Thẻ Đỏ</b> giới hạn để từ chối kết quả định mệnh. Dùng hết Thẻ Đỏ là món kế tiếp <b>bắt buộc đi ăn, miễn bàn cãi!</b>
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-purple-300/15">
            <div className="text-xs font-extrabold text-[#FAF5FF]">
              Số Thẻ Đỏ tối đa mỗi buổi đi ăn:
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((num) => (
                <button
                  key={num}
                  onClick={() => onChangeMaxVetoes(num)}
                  className={`py-2.5 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                    maxVetoes === num
                      ? 'bg-gradient-to-r from-rose-500 to-rose-700 text-white border-rose-300/50 shadow-sm'
                      : 'bg-black/30 text-[#C4B4D6] border-purple-300/15'
                  }`}
                >
                  {num} Thẻ {num === 1 ? '(Gắt!)' : num === 2 ? '(Chuẩn)' : '(Dễ)'}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-black/30 rounded-2xl p-3.5 border border-purple-300/15 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#FAF5FF]">Trạng thái buổi hôm nay</div>
              <div className="text-xs text-[#B8A8C9] mt-0.5">
                Đã dùng <b className="text-rose-300">{vetoesUsed}</b> / <b>{maxVetoes}</b> Thẻ Đỏ
              </div>
            </div>
            <button
              onClick={onResetSessionVetoes}
              className="px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Nạp lại Thẻ
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
