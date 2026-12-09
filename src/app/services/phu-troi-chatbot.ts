// Logic thuần (không Angular, không Firebase) của trợ lý sắp xe phụ trội:
// nhận dạng ý người sắp xe gõ, tạo / chốt / bỏ ghi nhận, đọc quy luật hiện hành từ docs, xuất Markdown.
// Dùng chung cho giao diện (tro-ly-sap-xe) và script scripts/phu-troi-chatbot.ts.

/** Loại ý người sắp xe muốn ghi. */
export type LoaiGhiNhan = 'y_tuong' | 'de_xuat' | 'chot';

/**
 * Trạng thái một ghi nhận:
 * moi = mới ghi (ý tưởng hoặc đề xuất, chưa quyết); da_chot = người sắp xe chốt là quy luật;
 * da_ap_dung = đã đưa vào code + docs (lịch đối chiếu hằng ngày đánh dấu); bo = bỏ.
 */
export type TrangThaiGhiNhan = 'moi' | 'da_chot' | 'da_ap_dung' | 'bo';

export interface LichSuGhiNhan {
  luc: string;
  hanhDong: 'tao' | 'chot' | 'bo' | 'ap_dung' | 'mo_lai';
  boi: string;
  ghiChu?: string;
}

export interface GhiNhanSapXe {
  id?: string;
  loai: LoaiGhiNhan;
  trangThai: TrangThaiGhiNhan;
  noiDung: string;
  /** Số quy luật trong docs mà ý này nhắc tới, vd. ['9d', '4']. */
  quyLuatLienQuan: string[];
  /** Ngày phiếu làm ví dụ, dạng dd/mm. */
  ngayViDu: string[];
  nguoiGhi: string;
  taoLuc: string;
  chotLuc?: string;
  chotBoi?: string;
  apDungLuc?: string;
  lichSu: LichSuGhiNhan[];
}

export interface NhanDangY {
  loai: LoaiGhiNhan;
  quyLuatLienQuan: string[];
  ngayViDu: string[];
}

export interface QuyLuatHienHanh {
  so: string;
  nhom: string;
  noiDung: string;
  nguon: string;
}

export const TEN_LOAI: Record<LoaiGhiNhan, string> = {
  y_tuong: 'Ý tưởng',
  de_xuat: 'Đề xuất quy luật',
  chot: 'Chốt quy luật',
};

export const TEN_TRANG_THAI: Record<TrangThaiGhiNhan, string> = {
  moi: 'Chờ quyết',
  da_chot: 'Đã chốt',
  da_ap_dung: 'Đã áp dụng',
  bo: 'Đã bỏ',
};

/** Bỏ dấu tiếng Việt, chữ thường, để so khớp từ khoá. */
export function boDau(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

const TU_CHOT = /\b(chot|xac nhan|ap dung luon|tu nay|tu hom nay|tu mai|bat dau ap dung)\b/;
const TU_DE_XUAT =
  /\b(de xuat|quy luat|luat|nen|bat buoc|luon luon|luon|khong bao gio|khong duoc|uu tien|chi khi|neu .* thi|thay vi|toi da|toi thieu)\b/;

/** Nhận dạng ý: loại, quy luật nhắc tới, ngày phiếu. Không cần AI. */
export function nhanDangY(text: string): NhanDangY {
  const t = boDau(text);
  let loai: LoaiGhiNhan = 'y_tuong';
  if (TU_CHOT.test(t)) loai = 'chot';
  else if (TU_DE_XUAT.test(t)) loai = 'de_xuat';

  const quyLuat = new Set<string>();
  for (const m of t.matchAll(/(?:quy luat|luat|#)\s*(?:so\s*)?(\d{1,2}[a-e]?'?)/g)) {
    quyLuat.add(m[1]);
  }

  const ngay = new Set<string>();
  for (const m of t.matchAll(/(?<![\d/.])(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?(?!\d|[/.]\d)/g)) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
      ngay.add(`${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}`);
    }
  }
  return { loai, quyLuatLienQuan: [...quyLuat], ngayViDu: [...ngay] };
}

/** Người dùng đang HỎI về quy luật (không phải ghi ý mới). */
export type YDinhHoi = { kieu: 'tat-ca' } | { kieu: 'cu-the'; so: string[] };

const TU_HOI_CHUNG =
  /\b(la gi|hien tai|hien hanh|dang ap dung|liet ke|cho (toi |minh )?xem|xem lai|hien thi|tom tat|nhung gi|gom nhung|co nhung|tat ca|toan bo|danh sach)\b/;
const TU_HOI_CU_THE = /\b(la gi|giai thich|noi gi|nghia la|the nao|ra sao|cho (toi |minh )?xem|xem)\b|\?\s*$/;

/**
 * Nhận ra câu hỏi xem quy luật, để trả lời ngay bằng danh sách quy luật thật (không đoán, không cần AI):
 * - "quy luật sắp xe hiện tại là gì" → tất cả;  - "luật 9d là gì" → riêng luật đó.
 * Câu có từ chốt ("chốt", "từ nay"...) hoặc không có từ hỏi thì không tính là câu hỏi.
 */
export function yDinhHoiQuyLuat(text: string): YDinhHoi | null {
  const t = boDau(text);
  if (TU_CHOT.test(t)) return null;
  const so = [...t.matchAll(/(?:quy luat|luat|#)\s*(?:so\s*)?(\d{1,2}[a-e]?'?)/g)].map(m => m[1]);
  if (so.length && TU_HOI_CU_THE.test(t)) return { kieu: 'cu-the', so: [...new Set(so)] };
  if (/\b(quy luat|luat)\b/.test(t) && TU_HOI_CHUNG.test(t)) return { kieu: 'tat-ca' };
  return null;
}

const MO_TA_NHOM: Record<string, string> = {
  'Chọn xe': 'dùng xe nào, bao nhiêu xe',
  'Chia người': 'ai đi xe nào, trạm nào ghép với trạm nào',
  'Trình bày': 'cách in phiếu Excel và PDF',
};

const CHU_GIAI = [
  'Chú giải:',
  '• Xe 16 chỗ chở 15 khách, xe 29 chỗ chở 28, xe 45 chỗ chở 44. Dư tối đa 6 người thì đi taxi.',
  '• Cụm B = Cổng 11 → Giáo xứ Đại Lộ; cụm C = Ngã 3 An Bình → Tân Mai; cụm D = CC Thanh Bình, Huỳnh Văn Lũy (luật 9c).',
  '• Trạm linh động = Phước Tân, Bến Gỗ, Long Bình Tân, Vũng Tàu: ghép vào xe nào còn chỗ (luật 8, 9d).',
];

/** Trình bày quy luật cho người sắp xe: gom theo nhóm, mỗi luật một dòng, kèm chú giải từ ngữ. */
export function trinhBayQuyLuat(quyLuat: QuyLuatHienHanh[], hoi: YDinhHoi): string {
  if (!quyLuat.length) {
    return 'Tôi chưa tải được danh sách quy luật hiện hành (kiểm tra server trợ lý đã chạy chưa: npm run dev:tro-ly).';
  }
  if (hoi.kieu === 'cu-the') {
    const dong: string[] = [];
    for (const so of hoi.so) {
      const q = quyLuat.find(x => x.so.toLowerCase() === so.toLowerCase());
      dong.push(q ? `Luật ${q.so} (${q.nhom}): ${q.noiDung}\nNguồn: ${q.nguon}` : `Không có luật số ${so} trong danh sách hiện hành.`);
    }
    dong.push('Gõ "quy luật hiện tại là gì" để xem tất cả, hoặc gõ ý mới nếu muốn đề xuất sửa.');
    return dong.join('\n\n');
  }
  const nhom: string[] = [];
  for (const q of quyLuat) if (!nhom.includes(q.nhom)) nhom.push(q.nhom);
  const out: string[] = [`Quy luật xếp xe phụ trội đang áp dụng (${quyLuat.length} luật):`];
  for (const n of nhom) {
    out.push('', `■ ${n.toUpperCase()}${MO_TA_NHOM[n] ? ' — ' + MO_TA_NHOM[n] : ''}`);
    for (const q of quyLuat.filter(x => x.nhom === n)) out.push(`• Luật ${q.so}: ${q.noiDung}`);
  }
  out.push('', ...CHU_GIAI, '', 'Gõ "luật 9d là gì" để xem một luật, hoặc gõ ý mới nếu muốn đề xuất sửa.');
  return out.join('\n');
}

/** Tạo một ghi nhận mới. Loại "chot" vẫn tạo ở trạng thái moi: chốt là một bước bấm xác nhận riêng. */
export function taoGhiNhan(
  noiDung: string,
  loai: LoaiGhiNhan,
  nguoiGhi: string,
  luc: string,
  nhanDang?: NhanDangY,
): GhiNhanSapXe {
  const nd = noiDung.trim();
  if (!nd) throw new Error('Nội dung trống');
  const nhan = nhanDang ?? nhanDangY(nd);
  return {
    loai,
    trangThai: 'moi',
    noiDung: nd,
    quyLuatLienQuan: nhan.quyLuatLienQuan,
    ngayViDu: nhan.ngayViDu,
    nguoiGhi,
    taoLuc: luc,
    lichSu: [{ luc, hanhDong: 'tao', boi: nguoiGhi }],
  };
}

/** Chốt: chỉ đề xuất / ý tưởng đang chờ mới chốt được. */
export function chotGhiNhan(g: GhiNhanSapXe, boi: string, luc: string, ghiChu?: string): GhiNhanSapXe {
  if (g.trangThai !== 'moi') throw new Error(`Không chốt được ghi nhận ở trạng thái "${TEN_TRANG_THAI[g.trangThai]}"`);
  return {
    ...g,
    trangThai: 'da_chot',
    chotBoi: boi,
    chotLuc: luc,
    lichSu: [...g.lichSu, { luc, hanhDong: 'chot', boi, ...(ghiChu ? { ghiChu } : {}) }],
  };
}

/** Bỏ: không bỏ ghi nhận đã áp dụng vào code (phải sửa code + docs). */
export function boGhiNhan(g: GhiNhanSapXe, boi: string, luc: string, ghiChu?: string): GhiNhanSapXe {
  if (g.trangThai === 'da_ap_dung' || g.trangThai === 'bo') {
    throw new Error(`Không bỏ được ghi nhận ở trạng thái "${TEN_TRANG_THAI[g.trangThai]}"`);
  }
  return {
    ...g,
    trangThai: 'bo',
    lichSu: [...g.lichSu, { luc, hanhDong: 'bo', boi, ...(ghiChu ? { ghiChu } : {}) }],
  };
}

/** Đánh dấu đã áp dụng vào code + docs (chỉ từ trạng thái đã chốt). */
export function apDungGhiNhan(g: GhiNhanSapXe, boi: string, luc: string, ghiChu?: string): GhiNhanSapXe {
  if (g.trangThai !== 'da_chot') throw new Error('Chỉ áp dụng được ghi nhận đã chốt');
  return {
    ...g,
    trangThai: 'da_ap_dung',
    apDungLuc: luc,
    lichSu: [...g.lichSu, { luc, hanhDong: 'ap_dung', boi, ...(ghiChu ? { ghiChu } : {}) }],
  };
}

/** Câu trả lời của trợ lý sau khi nhận dạng một ý. */
export function phanHoiBot(nhan: NhanDangY, quyLuat: QuyLuatHienHanh[]): string {
  const dong: string[] = [];
  dong.push(`Tôi hiểu đây là: ${TEN_LOAI[nhan.loai]}.`);
  for (const so of nhan.quyLuatLienQuan) {
    const q = quyLuat.find(x => x.so.toLowerCase() === so.toLowerCase());
    dong.push(q ? `Quy luật ${q.so} hiện tại: ${q.noiDung}` : `Chưa có quy luật số ${so} trong danh sách hiện hành.`);
  }
  if (nhan.ngayViDu.length) dong.push(`Ngày phiếu làm ví dụ: ${nhan.ngayViDu.join(', ')}.`);
  dong.push(
    nhan.loai === 'chot'
      ? 'Bấm "Lưu" để ghi lại, rồi bấm "Chốt" hai lần để xác nhận thành quy luật.'
      : 'Đổi loại nếu tôi hiểu sai, rồi bấm "Lưu" để ghi lại.',
  );
  return dong.join('\n');
}

/** Đọc các bảng quy luật ở mục "1. Quy luật đang áp dụng" của docs/quy-luat-xep-xe-phu-troi.md. */
export function docQuyLuatTuMarkdown(md: string): QuyLuatHienHanh[] {
  const ketQua: QuyLuatHienHanh[] = [];
  const batDau = md.indexOf('## 1.');
  if (batDau < 0) return ketQua;
  const ketThuc = md.indexOf('\n## ', batDau + 5);
  const phan = md.slice(batDau, ketThuc < 0 ? undefined : ketThuc);
  let nhom = '';
  for (const raw of phan.split(/\r?\n/)) {
    const dong = raw.trim();
    const h = /^###\s+(.+)$/.exec(dong);
    if (h) {
      nhom = h[1].trim();
      continue;
    }
    if (!dong.startsWith('|')) continue;
    const o = dong.slice(1, dong.endsWith('|') ? -1 : undefined).split('|').map(x => x.trim());
    if (o.length < 3 || o[0] === '#' || /^-+$/.test(o[0])) continue;
    ketQua.push({ so: o[0], nhom, noiDung: o[1], nguon: o[2] });
  }
  return ketQua;
}

function dongGhiNhan(g: GhiNhanSapXe): string[] {
  const d = [
    `### ${g.id ?? '(chưa có mã)'} · ${TEN_LOAI[g.loai]} · ${TEN_TRANG_THAI[g.trangThai]}`,
    '',
    g.noiDung,
    '',
    `- Ghi lúc: ${g.taoLuc}`,
  ];
  if (g.quyLuatLienQuan.length) d.push(`- Quy luật liên quan: ${g.quyLuatLienQuan.join(', ')}`);
  if (g.ngayViDu.length) d.push(`- Ngày phiếu ví dụ: ${g.ngayViDu.join(', ')}`);
  if (g.chotLuc) d.push(`- Chốt lúc: ${g.chotLuc}`);
  if (g.apDungLuc) d.push(`- Áp dụng lúc: ${g.apDungLuc}`);
  const ghiChu = g.lichSu.filter(l => l.ghiChu).map(l => `${l.hanhDong}: ${l.ghiChu}`);
  if (ghiChu.length) d.push(`- Ghi chú: ${ghiChu.join('; ')}`);
  d.push('');
  return d;
}

/** Xuất toàn bộ ghi nhận ra Markdown, nhóm theo trạng thái (đã chốt chưa áp dụng lên đầu). */
export function ghiNhanSangMarkdown(ds: GhiNhanSapXe[], luc: string): string {
  const thuTu: TrangThaiGhiNhan[] = ['da_chot', 'moi', 'da_ap_dung', 'bo'];
  const tieuDe: Record<TrangThaiGhiNhan, string> = {
    da_chot: 'Đã chốt, chờ áp dụng vào code',
    moi: 'Ý tưởng và đề xuất chờ quyết',
    da_ap_dung: 'Đã áp dụng',
    bo: 'Đã bỏ',
  };
  const out = [
    '# Ghi nhận của người sắp xe (trợ lý sắp xe)',
    '',
    `Đồng bộ lúc ${luc}. Tổng ${ds.length} ghi nhận. File này sinh tự động, đừng sửa tay.`,
    '',
  ];
  for (const tt of thuTu) {
    const nhom = ds.filter(g => g.trangThai === tt).sort((a, b) => a.taoLuc.localeCompare(b.taoLuc));
    out.push(`## ${tieuDe[tt]} (${nhom.length})`, '');
    if (!nhom.length) out.push('Không có.', '');
    for (const g of nhom) out.push(...dongGhiNhan(g));
  }
  return out.join('\n');
}
