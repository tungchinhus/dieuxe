/**
 * Bảng cấu hình duy nhất cho việc xếp xe phụ trội. Khi PDF mới cho thấy trạm đổi nhóm / đổi vị trí / đổi chỗ xếp,
 * chỉ sửa ở đây rồi chạy test đối chiếu PDF (src/app/services/testdata).
 *
 * Cơ sở: PDF "DS PHỤ TRỘI" 03.11, 06.11 (4 xe 16 chỗ), xếp tay 09.11 và 15 PDF ngày 04–22.05 (4–6 xe, có xe 45 chỗ).
 * Tên tuyến BH/HCM trong hệ thống KHÔNG dùng để chia xe vì không khớp cách điều xe thực tế.
 */

/**
 * Nhóm trạm (theo cách người điều xe chia):
 * - THU_DUC: Ngã 4 Thủ Đức, đông và đi được cả hai xe HCM (chia theo thứ tự chữ cái tên, xem service).
 * - BAC: xe HCM "phía bắc" (Bà Chiểu, Gò Vấp, Hóc Môn…). NAM: xe HCM "phía nam" (RMK, Hàng Xanh, Hòa Hảo…).
 * - B: Cổng 11 … Giáo xứ Đại Lộ. C: Ngã 3 An Bình … Vincom. D: Hãng dầu … Bưu điện Tỉnh.
 * - LINH_DONG: Phước Tân, Bến Gỗ, Long Bình Tân, Vũng Tàu: xe nào còn chỗ thì lên (xem PHU_TROI_FLOATING_RULES).
 */
export type PhuTroiStationClass = 'THU_DUC' | 'BAC' | 'NAM' | 'B' | 'C' | 'D' | 'LINH_DONG';

export interface PhuTroiStation {
  name: string;
  cls: PhuTroiStationClass;
}

/** Thứ tự đón trên phiếu. Trạm linh động đứng đầu xe nào nó lên nên được liệt kê trước (theo thứ tự thường gặp). */
export const PHU_TROI_STATIONS: readonly PhuTroiStation[] = [
  { name: 'Phước Tân (Cây xăng Toàn Dung)', cls: 'LINH_DONG' },
  { name: 'Ngã 3 Bến Gỗ', cls: 'LINH_DONG' },
  { name: 'Ngã 3 Long Bình Tân', cls: 'LINH_DONG' },
  { name: 'Ngã 4 Vũng Tàu (Ajinomoto)', cls: 'LINH_DONG' },

  { name: 'Ngã 4 Thủ Đức', cls: 'THU_DUC' },
  { name: 'RMK', cls: 'NAM' },
  { name: 'Ngã 3 Cát Lái', cls: 'NAM' },
  { name: 'Hàng Xanh (Gần Văn Thánh)', cls: 'NAM' },
  { name: 'Hàng Xanh', cls: 'NAM' },
  { name: 'Đinh Tiên Hoàng', cls: 'NAM' },
  { name: 'Hai Bà Trưng-ĐBP', cls: 'NAM' },
  // 16/11 (một xe HCM): Thủ Đức > Lý Tự Trọng > Bà Chiểu > Gò Vấp > Hòa Hảo — Hòa Hảo luôn đón cuối (tháng 5 cũng cuối xe nam).
  { name: 'Trường Lý Tự Trọng', cls: 'BAC' },
  { name: 'Bà Chiểu', cls: 'BAC' },
  { name: 'Chợ Gò Vấp', cls: 'BAC' },
  { name: 'Hóc Môn', cls: 'BAC' },
  { name: 'BV Hòa Hảo', cls: 'NAM' },

  { name: 'Cổng 11 (Cây xăng Thành Thái Thịnh)', cls: 'B' },
  { name: 'Công viên Tam Hiệp', cls: 'B' },
  { name: 'BV Đồng Nai', cls: 'B' },
  { name: 'Nhà trẻ Hoa Sen', cls: 'B' },
  { name: 'BV 7B', cls: 'B' },
  { name: 'BV Tâm Hồng Phước', cls: 'B' },
  { name: 'Giáo xứ Lộc Lâm', cls: 'B' },
  { name: 'Giáo xứ Đại Lộ', cls: 'B' },

  { name: 'Ngã 3 An Bình', cls: 'C' },
  { name: 'Trường Tiểu học An Bình', cls: 'C' },
  { name: 'UBND P.Bình Đa', cls: 'C' },
  { name: 'Đầu đường Trần Quốc Toản', cls: 'C' },
  { name: 'Chùa Long Quang Tự', cls: 'C' },
  { name: 'Cổng chào Tân Mai', cls: 'C' },
  { name: 'Ngã 4 Vincom', cls: 'C' },

  { name: 'Cầu Hiệp Hòa', cls: 'D' },
  { name: 'Ngã 3 Hãng dầu', cls: 'D' },
  { name: 'Hà Huy Giáp', cls: 'D' },
  { name: 'Chung cư Thanh Bình', cls: 'D' },
  { name: 'Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', cls: 'D' },
  { name: 'Bưu điện Tỉnh', cls: 'D' },
];

/** Nơi một trạm linh động có thể lên xe, theo thứ tự ưu tiên; xe nào còn nhiều chỗ nhất trong nhóm thì lên trước. */
export type PhuTroiFloatingTarget =
  | 'HCM'
  | 'HCM_NAM'
  | 'HCM_NAM_SPARE'
  | 'HCM_BAC'
  | 'B'
  | 'B_BIG'
  | 'C'
  | 'C_BIG'
  | 'C_SMALL'
  | 'HCM_OR_C_SMALL'
  | 'D'
  | 'D_SMALL';

/**
 * Quy luật rút ra từ 19 ngày PDF (dò trên tất cả các ngày, giữ tháng 11 xe 16 chỗ khớp tuyệt đối), bổ sung 01–04/12/2026:
 * - Long Bình Tân (xếp trước): xe lớn (29/45 chỗ) của cụm C; ngày cụm C đi xe 16 chỗ (02–04/12, 4 xe 16 chỗ) thì lên
 *   xe HCM phía nam hoặc xe cụm C, xe nào còn nhiều chỗ hơn (bằng nhau thì xe HCM); rồi xe cụm D, xe HCM phía nam.
 * - Bến Gỗ: như Long Bình Tân khi cụm C đi xe 16 chỗ (02/12 sang xe C vì xe HCM chỉ còn 1 chỗ, 03–04/12 xe HCM);
 *   không thì xe HCM phía nam nếu đón xong vẫn còn ít nhất một ghế trống (12/11: HCM 13 + 2 sẽ đầy 15 → sang xe C),
 *   không thì xe cụm C.
 * - Vũng Tàu: xe HCM phía nam nếu vừa nguyên trạm (30/11, 01/12), không thì xe 16 chỗ của cụm D (02–04/12), rồi xe cụm C.
 * - Phước Tân (xếp cuối): xe HCM phía nam nếu vừa nguyên trạm, không thì xe lớn (29/45 chỗ) của cụm B, rồi xe HCM bất kỳ;
 *   không vừa đâu thì lên xe còn nhiều chỗ nhất (02–04/12: xe cụm D), phần quá tải tách sang xe khác (02/12: 2 người sang xe B).
 * "Xe lớn" (_BIG) là xe trên 15 chỗ khách; _SPARE là đích chỉ nhận khi còn dư ghế sau khi đón; HCM_OR_C_SMALL chỉ có khi
 * cụm C có xe 16 chỗ. Không có chỗ nào vừa thì lên xe còn nhiều chỗ nhất (sau đó phần quá tải chuyển sang xe khác hoặc taxi).
 */
export const PHU_TROI_FLOATING_RULES: Readonly<Record<string, readonly PhuTroiFloatingTarget[]>> = {
  'Ngã 3 Bến Gỗ': ['HCM_OR_C_SMALL', 'HCM_NAM_SPARE', 'C'],
  'Phước Tân (Cây xăng Toàn Dung)': ['HCM_NAM', 'B_BIG', 'HCM'],
  'Ngã 4 Vũng Tàu (Ajinomoto)': ['HCM_NAM', 'D_SMALL', 'C'],
  'Ngã 3 Long Bình Tân': ['C_BIG', 'HCM_OR_C_SMALL', 'D', 'HCM_NAM'],
};

/** Thứ tự xếp các trạm linh động (trạm xếp trước chiếm chỗ trước). */
export const PHU_TROI_FLOATING_ORDER: readonly string[] = [
  'Ngã 3 Long Bình Tân',
  'Ngã 3 Bến Gỗ',
  'Ngã 4 Vũng Tàu (Ajinomoto)',
  'Phước Tân (Cây xăng Toàn Dung)',
];

/** Dư tối đa chừng này người thì đi taxi, không thuê thêm xe (trước là 6; 18/12 và 21/12 dư 6 người đều lấy thêm chỗ xe, không gọi taxi). */
export const PHU_TROI_MAX_TAXI_OVERFLOW = 5;

/**
 * Các tuyến lượt phụ trội theo "Lịch trình xe đưa rước", trạm liệt kê từ công ty (KCN Long Đức) đi ra.
 * Dùng để biết trạm nào gần công ty (số trạm đi qua ít hơn) khi phải cho người đi taxi.
 */
export const PHU_TROI_ROUTES: Readonly<Record<string, readonly string[]>> = {
  HCM01: [
    'Ngã 3 Bến Gỗ', 'Ngã 3 Long Bình Tân', 'Ngã 4 Thủ Đức', 'RMK', 'Ngã 3 Cát Lái', 'Hàng Xanh (Gần Văn Thánh)',
    'Đinh Tiên Hoàng', 'Hai Bà Trưng-ĐBP', 'BV Hòa Hảo',
  ],
  HCM02: [
    'Ngã 3 Bến Gỗ', 'Ngã 3 Long Bình Tân', 'Ngã 4 Thủ Đức', 'RMK', 'Ngã 3 Cát Lái', 'Hàng Xanh (Gần Văn Thánh)',
    'Bà Chiểu', 'Trường Lý Tự Trọng',
  ],
  HCM03: [
    'Ngã 3 Bến Gỗ', 'Ngã 3 Long Bình Tân', 'Ngã 4 Thủ Đức', 'RMK', 'Ngã 3 Cát Lái', 'Hàng Xanh (Gần Văn Thánh)',
    'Bà Chiểu', 'Chợ Gò Vấp', 'Hóc Môn',
  ],
  BH01: [
    'Phước Tân (Cây xăng Toàn Dung)', 'Cổng 11 (Cây xăng Thành Thái Thịnh)', 'Công viên Tam Hiệp', 'BV Đồng Nai',
    'Nhà trẻ Hoa Sen', 'BV Tâm Hồng Phước', 'Giáo xứ Lộc Lâm', 'Giáo xứ Đại Lộ',
  ],
  BH02: [
    'Phước Tân (Cây xăng Toàn Dung)', 'Cổng 11 (Cây xăng Thành Thái Thịnh)', 'Công viên Tam Hiệp', 'BV Đồng Nai',
    'Nhà trẻ Hoa Sen', 'BV 7B',
  ],
  BH03: [
    'Phước Tân (Cây xăng Toàn Dung)', 'Ngã 3 Bến Gỗ', 'Ngã 3 Long Bình Tân', 'Ngã 4 Vũng Tàu (Ajinomoto)',
    'Trường Tiểu học An Bình', 'Ngã 3 An Bình', 'UBND P.Bình Đa', 'Đầu đường Trần Quốc Toản', 'Cổng chào Tân Mai',
    'Chùa Long Quang Tự', 'Ngã 4 Vincom', 'Bưu điện Tỉnh',
  ],
  BH04: [
    'Phước Tân (Cây xăng Toàn Dung)', 'Ngã 3 Bến Gỗ', 'Ngã 3 Long Bình Tân', 'Ngã 4 Vũng Tàu (Ajinomoto)',
    'Cầu Hiệp Hòa', 'Ngã 3 Hãng dầu', 'Hà Huy Giáp', 'Chung cư Thanh Bình', 'Ngã 3 Huỳnh Văn Lũy (đối diện Metro)',
    'Bưu điện Tỉnh',
  ],
};

/** Trạm không lên xe đưa đón (khớp phần đầu tên sau khi bỏ dấu, chữ thường): tự túc, làm xuyên đêm. */
export const PHU_TROI_NON_SHUTTLE_STATIONS: readonly string[] = ['tự túc', 'ca qua đêm'];

/** Thứ tự đón toàn tuyến. */
export const PHU_TROI_STATION_ORDER: readonly string[] = PHU_TROI_STATIONS.map(station => station.name);

/**
 * Các cách viết khác (do nhân viên nhập khi import) được xem là cùng một trạm với tên chuẩn trong PHU_TROI_STATIONS.
 * Khóa là tên chuẩn trong bảng trên; giá trị là các tên đồng nghĩa (so khớp không phân biệt dấu, hoa thường,
 * viết tắt hay khoảng trắng quanh dấu gạch ngang).
 */
export const PHU_TROI_STATION_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'Ngã 4 Vũng Tàu (Ajinomoto)': ['Ngã Tư Vũng Tàu', 'Ngã 4 Vũng Tàu'],
  'Hai Bà Trưng-ĐBP': ['Hai Bà Trưng'],
  'Chợ Gò Vấp': ['Gò Vấp'],
};

/** Cách viết đầy đủ → viết tắt, để "Bệnh viện 7B" và "BV 7B" là cùng một trạm (áp dụng trên chuỗi đã bỏ dấu). */
const STATION_ABBREVIATIONS: readonly [RegExp, string][] = [
  [/\bbenh vien\b/g, 'bv'],
  [/\bgiao xu\b/g, 'gx'],
  [/\bnga ba\b/g, 'nga 3'],
  [/\bnga tu\b/g, 'nga 4'],
  [/\bchung cu\b/g, 'cc'],
  [/\btieu hoc\b/g, 'th'],
  [/\buy ban nhan dan\b/g, 'ubnd'],
];

/** Chuẩn hóa chuỗi để so khớp (bỏ dấu, chữ thường, gộp khoảng trắng). */
export function foldPhuTroiText(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function rawStationKey(tramXe: string): string {
  const folded = foldPhuTroiText(tramXe).replace(/\s*-\s*/g, '-');
  return STATION_ABBREVIATIONS.reduce((s, [full, short]) => s.replace(full, short), folded);
}

const CANONICAL_STATION_BY_KEY: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  for (const station of PHU_TROI_STATIONS) {
    map.set(rawStationKey(station.name), station.name);
  }
  for (const [canonical, aliases] of Object.entries(PHU_TROI_STATION_ALIASES)) {
    for (const alias of aliases) {
      map.set(rawStationKey(alias), canonical);
    }
  }
  return map;
})();

/** Tên trạm chuẩn: nếu khớp tên trong bảng (kể cả viết tắt hoặc tên đồng nghĩa khi import) thì trả tên chuẩn. */
export function canonicalStationName(tramXe: string): string {
  const trimmed = String(tramXe ?? '').trim();
  if (!trimmed) return '';
  return CANONICAL_STATION_BY_KEY.get(rawStationKey(trimmed)) ?? trimmed;
}

/** Khóa so khớp trạm: đã bỏ dấu, quy đổi viết tắt và gom các tên đồng nghĩa về cùng một khóa. */
export function canonicalStationKey(tramXe: string): string {
  const raw = rawStationKey(tramXe);
  const canonical = CANONICAL_STATION_BY_KEY.get(raw);
  return canonical ? rawStationKey(canonical) : raw;
}
