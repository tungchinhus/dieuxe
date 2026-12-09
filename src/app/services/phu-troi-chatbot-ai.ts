// Phần Gemini của trợ lý sắp xe: tạo prompt và đọc kết quả. Logic thuần, không Angular, không gọi mạng
// (gọi mạng nằm ở tro-ly-ai.service.ts) nên test được.
//
// Gemini chỉ giúp HIỂU ý người gõ: loại ý, quy luật liên quan, ngày phiếu, câu trả lời gợi ý.
// Việc LƯU và CHỐT luôn do người bấm nút; Gemini không ghi gì.

import { LoaiGhiNhan, NhanDangY, QuyLuatHienHanh, TEN_LOAI } from './phu-troi-chatbot';

export const MODEL_TRO_LY = 'gemini-2.5-flash';

export interface PhanTichAi extends Omit<NhanDangY, 'loai'> {
  /** 'hoi' = người dùng chỉ hỏi / nhờ giải thích, không có gì để lưu. */
  loai: LoaiGhiNhan | 'hoi';
  /** Câu trả lời hiển thị cho người sắp xe. */
  traLoi: string;
}

export const SYSTEM_PROMPT_TRO_LY = `Bạn là trợ lý của người sắp xe phụ trội (xe đưa đón nhân viên làm thêm giờ) tại một nhà máy ở Đồng Nai.
Người sắp xe gõ ý tưởng, đề xuất hoặc quy luật họ muốn chốt. Việc của bạn là HIỂU ý, đối chiếu với danh sách quy luật hiện hành được đưa kèm, rồi trả JSON.

Phân loại "loai":
- "y_tuong": nhận xét, thắc mắc, ý chưa thành quy tắc.
- "de_xuat": đề nghị một quy tắc xếp xe (nên, ưu tiên, không được, khi nào thì...).
- "chot": người dùng khẳng định quy tắc đã quyết, muốn áp dụng (chốt, từ nay, xác nhận...).
- "hoi": người dùng chỉ HỎI, xem hoặc nhờ giải thích quy luật hay cách xếp xe, không đề nghị thay đổi gì.

Trả đúng một JSON, không thêm chữ nào khác:
{
  "loai": "y_tuong" | "de_xuat" | "chot" | "hoi",
  "quyLuatLienQuan": ["số quy luật trong danh sách mà ý này nhắc tới hoặc mâu thuẫn, vd 9d"],
  "ngayViDu": ["dd/mm của các phiếu được nêu làm ví dụ"],
  "traLoi": "tiếng Việt, xem hướng dẫn bên dưới"
}

Với loai "hoi": trả lời thẳng vào câu hỏi bằng các quy luật trong danh sách, nêu số luật, giải thích bằng lời của người sắp xe (câu ngắn, dễ hiểu, thêm ví dụ nhỏ nếu cần); đã hỏi chung thì liệt kê đầy đủ theo nhóm, KHÔNG hỏi ngược lại họ muốn xem nhóm nào. Không có trong danh sách thì nói rõ là chưa có quy luật đó.
Với các loại còn lại, 2-5 câu: nói bạn hiểu ý là gì; nếu ý này trùng hoặc mâu thuẫn với một quy luật hiện hành thì nêu rõ số quy luật; nếu thiếu thông tin (xe nào, trạm nào, ngày nào, điều kiện nào) thì hỏi lại một câu cụ thể. Không nói là đã lưu hay đã chốt: người dùng tự bấm "Lưu" và "Chốt". Không bịa quy luật không có trong danh sách. Không nhắc tên hay số điện thoại nhân viên.`;

/** Nội dung gửi kèm: danh sách quy luật hiện hành và ý người dùng vừa gõ. */
export function taoPromptNguoiDung(text: string, quyLuat: QuyLuatHienHanh[]): string {
  const ds = quyLuat.length
    ? quyLuat.map(q => `${q.so}. [${q.nhom}] ${q.noiDung} (nguồn: ${q.nguon})`).join('\n')
    : '(chưa tải được danh sách quy luật)';
  return `QUY LUẬT HIỆN HÀNH:\n${ds}\n\nÝ NGƯỜI DÙNG VỪA GÕ:\n${text.trim()}`;
}

const LOAI_HOP_LE = ['y_tuong', 'de_xuat', 'chot', 'hoi'];

/** Đọc kết quả Gemini (có thể bọc trong ```json); trả null nếu không dùng được. */
export function docPhanTichAi(raw: string): PhanTichAi | null {
  const m = /\{[\s\S]*\}/.exec(String(raw ?? ''));
  if (!m) return null;
  let o: any;
  try {
    o = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object') return null;
  if (!LOAI_HOP_LE.includes(o.loai)) return null;
  const traLoi = typeof o.traLoi === 'string' ? o.traLoi.trim().slice(0, 3000) : '';
  if (!traLoi) return null;
  return {
    loai: o.loai,
    quyLuatLienQuan: danhSachChuoi(o.quyLuatLienQuan).filter(s => /^\d{1,2}[a-e]?'?$/i.test(s)),
    ngayViDu: danhSachChuoi(o.ngayViDu).filter(s => /^\d{2}\/\d{2}$/.test(s)),
    traLoi,
  };
}

/**
 * Kết hợp Gemini với nhận dạng từ khoá: loại lấy theo Gemini; quy luật và ngày lấy hợp của hai bên
 * để không mất thông tin mà từ khoá bắt được chắc chắn (vd. "luật 9d", "01/12").
 */
export function gopNhanDang(tuKhoa: NhanDangY, ai: PhanTichAi): NhanDangY {
  return {
    loai: ai.loai === 'hoi' ? tuKhoa.loai : ai.loai,
    quyLuatLienQuan: [...new Set([...tuKhoa.quyLuatLienQuan, ...ai.quyLuatLienQuan])],
    ngayViDu: [...new Set([...tuKhoa.ngayViDu, ...ai.ngayViDu])],
  };
}

/** Câu chốt đuôi cho tin trả lời, giống phanHoiBot của bản từ khoá. */
export function cauHuongDan(loai: LoaiGhiNhan): string {
  return loai === 'chot'
    ? 'Bấm "Lưu" để ghi lại, rồi bấm "Chốt" hai lần để xác nhận thành quy luật.'
    : `Tôi xếp đây là: ${TEN_LOAI[loai]}. Đổi loại nếu chưa đúng, rồi bấm "Lưu" để ghi lại.`;
}

function danhSachChuoi(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map(s => s.trim()) : [];
}
