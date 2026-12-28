import { FoodPlace, MenuItem } from '../types'

export interface ResolvedPlaceMenu {
  items: MenuItem[]
  isCurated: boolean
  subtitle: string
}

const CURATED_MENUS: Record<string, MenuItem[]> = {
  'seed-q1-1': [
    { id: 'm1', name: 'Phở Thố Đá Đặc Biệt (Bánh phở tươi)', price: 115000, tag: 'best_seller', description: 'Tô đá sôi sùng sục, tái nạm gầu gân bò viên' },
    { id: 'm2', name: 'Phở Tái Nạm Truyền Thống', price: 75000, tag: 'must_try', description: 'Nước dùng xương bò hầm thanh ngọt' },
    { id: 'm3', name: 'Phở Sườn Bò Non', price: 95000, description: 'Sườn hầm mềm rục, đậm vị' },
    { id: 'm4', name: 'Quẩy giòn + Trứng chần', price: 18000 },
    { id: 'm5', name: 'Trà đá / Nước sâm mát', price: 15000, tag: 'drink' },
  ],
  'seed-q1-2': [
    { id: 'm1', name: 'Cơm Tấm Sườn Bì Chả Trứng Ốp La', price: 65000, tag: 'best_seller', description: 'Đầy đủ topping, mỡ hành tóp mỡ thơm lừng' },
    { id: 'm2', name: 'Cơm Tấm Sườn Cốt Lết Nướng Mật Ong', price: 52000, tag: 'must_try' },
    { id: 'm3', name: 'Cơm Tấm Ba Rọi Nướng Cháy Cạnh', price: 58000 },
    { id: 'm4', name: 'Canh khổ qua nhồi thịt / Canh chua', price: 15000 },
    { id: 'm5', name: 'Sữa đậu nành / Trà tắc', price: 12000, tag: 'drink' },
  ],
  'seed-q1-3': [
    { id: 'm1', name: 'Pizza 4 Cheese (Phô mai tự làm + Mật ong)', price: 248000, tag: 'best_seller', description: 'Huyền thoại 4P’s, béo thơm không ngấy' },
    { id: 'm2', name: 'Pizza Burrata Parma Ham (Half & Half)', price: 298000, tag: 'must_try', description: 'Phô mai Burrata tươi cắt chảy giữa bánh' },
    { id: 'm3', name: 'Mì Ý Cua Sốt Kem Cà Chua (Crab Tomato Cream)', price: 248000, tag: 'best_seller', description: 'Thịt cua nhiều, sốt sánh đậm đà' },
    { id: 'm4', name: 'Salad Trái Cây & Phô Mai Ricotta', price: 138000 },
    { id: 'm5', name: 'Trà Đào / Chanh Dây Thủ Công', price: 55000, tag: 'drink' },
  ],
  'seed-q1-4': [
    { id: 'm1', name: 'Lẩu Bò Thập Cẩm Nồi Nhỏ (2 người)', price: 220000, tag: 'best_seller', description: 'Gân, nạm, bò viên, lá sách, tàu hũ ky, rau mì' },
    { id: 'm2', name: 'Lẩu Đuôi Bò Thuốc Bắc', price: 260000, tag: 'must_try' },
    { id: 'm3', name: 'Bò Nướng Ngói / Bò Lúc Lắc', price: 125000 },
    { id: 'm4', name: 'Đĩa thịt bò tái gọi thêm', price: 75000 },
    { id: 'm5', name: 'Nước ngọt / Trà đá bình', price: 20000, tag: 'drink' },
  ],
  'seed-q1-5': [
    { id: 'm1', name: 'Sashimi Cá Hồi Na Uy Tươi (5 miếng)', price: 158000, tag: 'best_seller' },
    { id: 'm2', name: 'Cơm Cuộn Lươn Nhật & Bơ (Unagi Avocado Roll)', price: 185000, tag: 'must_try' },
    { id: 'm3', name: 'Set Sushi Tổng Hợp Cho 2 Người', price: 320000, tag: 'best_seller' },
    { id: 'm4', name: 'Mì Udon Hải Sản Nóng', price: 128000 },
    { id: 'm5', name: 'Trà Xanh Nhật Lạnh / Nóng', price: 35000, tag: 'drink' },
  ],
  'seed-q1-6': [
    { id: 'm1', name: 'Ốc Hương Xào Trứng Muối + Bánh Mì', price: 110000, tag: 'best_seller', description: 'Sốt trứng muối béo sệt chấm bánh mì cực dính' },
    { id: 'm2', name: 'Ốc Len Xào Dừa', price: 85000, tag: 'must_try' },
    { id: 'm3', name: 'Sò Điệp Nướng Mỡ Hành Đậu Phộng', price: 80000 },
    { id: 'm4', name: 'Răng Mực Xào Bơ Tỏi Cay', price: 95000 },
    { id: 'm5', name: 'Trà tắc xí muội / Nước ngọt', price: 20000, tag: 'drink' },
  ],
  'seed-q1-7': [
    { id: 'm1', name: 'Mẹt Bún Đậu Tá Lả (Cho 2 người)', price: 125000, tag: 'best_seller', description: 'Đậu rán giòn, chả cốm, thịt chân giò, nem chua rán, dồi sụn' },
    { id: 'm2', name: 'Bún Đậu Đầy Đủ 1 Người', price: 65000, tag: 'must_try' },
    { id: 'm3', name: 'Nem Chua Rán Hà Nội (Đĩa 6 cái)', price: 45000 },
    { id: 'm4', name: 'Nước Sấu Đá / Nước Mơ', price: 18000, tag: 'drink' },
  ],
  'seed-q1-8': [
    { id: 'm1', name: 'Trà Sữa Ô Long Nướng Trân Châu Ô Long', price: 59000, tag: 'best_seller' },
    { id: 'm2', name: 'Trà Bơ Già Dừa Non / Trà Vải', price: 55000, tag: 'must_try' },
    { id: 'm3', name: 'Cà Phê Bơ / Bạc Xỉu Kem Muối', price: 49000, tag: 'drink' },
    { id: 'm4', name: 'Bánh Tiramisu / Croissant Trứng Muối', price: 45000 },
  ],
  'seed-cg-1': [
    { id: 'm1', name: 'Bún Chả Quạt Than Đặc Biệt', price: 55000, tag: 'best_seller', description: 'Thịt ba chỉ + chả băm nướng than hoa thơm nức' },
    { id: 'm2', name: 'Nem Cua Bể Giòn Rụm (1 chiếc lớn)', price: 32000, tag: 'must_try' },
    { id: 'm3', name: 'Chả Lá Lốt Nướng Thêm', price: 35000 },
    { id: 'm4', name: 'Trà Đá / Nước Sấu', price: 12000, tag: 'drink' },
  ],
  'seed-cg-2': [
    { id: 'm1', name: 'Buffet Xèo Xèo Classic (Giá/người)', price: 419000, tag: 'best_seller', description: 'Ba chỉ bò Mỹ, nạc vai, dẻ sườn, panchan & lẩu kim chi' },
    { id: 'm2', name: 'Combo Nướng Gọi Món Cho 2 Người', price: 495000, tag: 'must_try' },
    { id: 'm3', name: 'Cơm Trộn Bát Đá Bibimbap', price: 99000 },
    { id: 'm4', name: 'Mì Lạnh Trộn Cay / Nước', price: 89000 },
    { id: 'm5', name: 'Coca / Trà Đào Chanh Sả', price: 39000, tag: 'drink' },
  ],
  'seed-cg-4': [
    { id: 'm1', name: 'Vé Buffet Lẩu Tokbokki (Giá/người)', price: 139000, tag: 'best_seller', description: 'Tự pha sốt, 7 loại tokbokki, chả cá xiên, gà rán, miến cuộn' },
    { id: 'm2', name: 'Vòng Phô Mai Kéo Sợi (Gọi thêm cho 2 người)', price: 69000, tag: 'must_try', description: 'Chấm gà rán và tokbokki cực cuốn' },
    { id: 'm3', name: 'Nước ngọt refill thoải mái', price: 0, tag: 'drink', description: 'Đã gồm trong vé buffet' },
  ],
  'seed-bt-2': [
    { id: 'm1', name: 'Lẩu Gà Lá É Nồi Nhỏ (Nửa con - 2 người)', price: 220000, tag: 'best_seller', description: 'Gà ta dai ngọt, măng tươi, nấm bào ngư, lá é thơm, bún' },
    { id: 'm2', name: 'Lẩu Gà Lá É Nồi Lớn (1 con)', price: 320000 },
    { id: 'm3', name: 'Lòng Gà Trứng Non Gọi Thêm', price: 65000, tag: 'must_try' },
    { id: 'm4', name: 'Trà Đá / Nước Ngọt', price: 18000, tag: 'drink' },
  ],
}

function generateSmartMenu(place: FoodPlace): MenuItem[] {
  const text = `${place.name} ${place.dishType}`.toLowerCase()
  const mult = place.priceLevel === 3 ? 1.8 : place.priceLevel === 2 ? 1.2 : 1

  const roundK = (v: number) => Math.round((v * mult) / 5000) * 5000

  if (/(phở|pho)/i.test(text)) {
    return [
      { id: 'est-1', name: 'Phở Bò Tái Nạm / Đặc Biệt', price: roundK(55000), tag: 'best_seller' },
      { id: 'est-2', name: 'Phở Tái Gầu / Bò Viên', price: roundK(50000), tag: 'must_try' },
      { id: 'est-3', name: 'Quẩy nóng + Trứng chần', price: 15000 },
      { id: 'est-4', name: 'Trà đá / Nước ngọt', price: 12000, tag: 'drink' },
    ]
  }

  if (/(bún bò|bun bo)/i.test(text)) {
    return [
      { id: 'est-1', name: 'Bún Bò Huế Đầy Đủ (Nạm, Giò, Chả Cua)', price: roundK(55000), tag: 'best_seller' },
      { id: 'est-2', name: 'Bún Bò Tái Gân Chả', price: roundK(50000), tag: 'must_try' },
      { id: 'est-3', name: 'Chả Huế gói lá gọi thêm', price: 15000 },
      { id: 'est-4', name: 'Trà đá / Sữa đậu nành', price: 12000, tag: 'drink' },
    ]
  }

  if (/(bún đậu|bun dau)/i.test(text)) {
    return [
      { id: 'est-1', name: 'Mẹt Bún Đậu Thập Cẩm 2 Người', price: roundK(115000), tag: 'best_seller' },
      { id: 'est-2', name: 'Nem Chua Rán / Chả Cốm Thêm', price: roundK(35000), tag: 'must_try' },
      { id: 'est-3', name: 'Trà Tắc / Nước Sấu Đá', price: 18000, tag: 'drink' },
    ]
  }

  if (/(cơm|com )/i.test(text)) {
    return [
      { id: 'est-1', name: 'Cơm Sườn Bì Chả / Cơm Đặc Biệt', price: roundK(55000), tag: 'best_seller' },
      { id: 'est-2', name: 'Cơm Gà Xối Mỡ / Ba Rọi Kho', price: roundK(50000), tag: 'must_try' },
      { id: 'est-3', name: 'Canh chua / Canh rong biển', price: 15000 },
      { id: 'est-4', name: 'Trà đá / Nước sâm', price: 12000, tag: 'drink' },
    ]
  }

  if (place.category === 'lau_nuong') {
    return [
      { id: 'est-1', name: 'Combo Lẩu / Nướng Cho 2 Người', price: roundK(240000), tag: 'best_seller', description: 'Thịt bò, hải sản, rau nấm & nước chấm đặc trưng' },
      { id: 'est-2', name: 'Ba Chỉ Bò Mỹ / Thịt Nướng Gọi Thêm', price: roundK(85000), tag: 'must_try' },
      { id: 'est-3', name: 'Khoai Tây Chiên / Salad Trộn', price: roundK(45000) },
      { id: 'est-4', name: 'Nước ngọt / Trà chanh tươi', price: 25000, tag: 'drink' },
    ]
  }

  if (place.category === 'han_nhat') {
    return [
      { id: 'est-1', name: 'Món Chính Đặc Trưng (Sushi / Ramen / Tokbokki)', price: roundK(95000), tag: 'best_seller' },
      { id: 'est-2', name: 'Set Chia Sẻ 2 Người (Roll + Salad + Mì)', price: roundK(195000), tag: 'must_try' },
      { id: 'est-3', name: 'Gà Sốt Phô Mai / Takoyaki Khai Vị', price: roundK(65000) },
      { id: 'est-4', name: 'Trà Gạo Rang / Soda Trái Cây', price: 32000, tag: 'drink' },
    ]
  }

  if (place.category === 'au') {
    return [
      { id: 'est-1', name: 'Pizza Size M / Burger Đặc Biệt', price: roundK(145000), tag: 'best_seller' },
      { id: 'est-2', name: 'Mì Ý Sốt Kem / Bò Bằm', price: roundK(95000), tag: 'must_try' },
      { id: 'est-3', name: 'Khoai Tây Phô Mai / Cánh Gà BBQ', price: roundK(65000) },
      { id: 'est-4', name: 'Coca / Trà Đào Cam Sả', price: 32000, tag: 'drink' },
    ]
  }

  if (place.category === 'an_vat') {
    return [
      { id: 'est-1', name: 'Món Best-seller (Ốc xào bơ / Bánh tráng / Gỏi)', price: roundK(65000), tag: 'best_seller' },
      { id: 'est-2', name: 'Món Nướng / Chiên Giòn Nhâm Nhi', price: roundK(55000), tag: 'must_try' },
      { id: 'est-3', name: 'Chè / Kem Tráng Miệng Mát Lạnh', price: roundK(30000) },
      { id: 'est-4', name: 'Trà Tắc / Nước Mía / Soda', price: 20000, tag: 'drink' },
    ]
  }

  if (place.category === 'cafe') {
    return [
      { id: 'est-1', name: 'Trà Sữa Signature / Ô Long Kem Cheese', price: roundK(48000), tag: 'best_seller' },
      { id: 'est-2', name: 'Trà Trái Cây Nhiệt Đới / Cà Phê Muối', price: roundK(45000), tag: 'must_try' },
      { id: 'est-3', name: 'Bánh Ngọt / Croissant Ăn Kèm', price: roundK(39000) },
    ]
  }

  if (place.category === 'nuoc') {
    return [
      { id: 'est-1', name: `${place.dishType} Tô Đặc Biệt`, price: roundK(55000), tag: 'best_seller' },
      { id: 'est-2', name: `${place.dishType} Tô Thường`, price: roundK(45000) },
      { id: 'est-3', name: 'Topping / Chả gọi thêm', price: 15000 },
      { id: 'est-4', name: 'Trà đá / Nước ngọt', price: 12000, tag: 'drink' },
    ]
  }

  return [
    { id: 'est-1', name: `Món chính đặc trưng (${place.dishType})`, price: roundK(65000), tag: 'best_seller' },
    { id: 'est-2', name: 'Món ăn kèm / Khai vị cho 2 người', price: roundK(45000), tag: 'must_try' },
    { id: 'est-3', name: 'Đồ uống giải khát', price: 20000, tag: 'drink' },
  ]
}

export function getResolvedMenuForPlace(
  place: FoodPlace,
  customItems: MenuItem[] = []
): ResolvedPlaceMenu {
  const curated = place.menu && place.menu.length > 0 ? place.menu : CURATED_MENUS[place.id]
  if (curated) {
    return {
      items: [...customItems, ...curated],
      isCurated: true,
      subtitle: 'Thực đơn món nổi bật & giá tham khảo tại quán',
    }
  }

  return {
    items: [...customItems, ...generateSmartMenu(place)],
    isCurated: false,
    subtitle: 'Menu ước lượng theo loại quán (bấm nút bên dưới để xem ảnh Menu thật trên Google Maps / ShopeeFood)',
  }
}

export function formatVnd(amount: number): string {
  if (amount <= 0) return 'Miễn phí'
  return `${Math.round(amount / 1000).toLocaleString('vi-VN')}k`
}

export function buildGoogleMapsMenuUrl(place: Pick<FoodPlace, 'name' | 'area' | 'address'>): string {
  const q = `${place.name} menu ${place.area || place.address}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

export function buildFoodAppMenuSearchUrl(place: Pick<FoodPlace, 'name' | 'area' | 'address'>): string {
  const parts = (place.area || place.address || '').split(',').map((s) => s.trim()).filter(Boolean)
  const city = parts.length > 0 ? parts[parts.length - 1] : ''
  const q = `${place.name} ${city} menu shopeefood grabfood`.trim()
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`
}
