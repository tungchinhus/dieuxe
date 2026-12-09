// Nối trợ lý sắp xe (web) với việc học quy luật trên máy chủ dự án.
//
//   node scripts/phu-troi-chatbot.mjs quy-luat
//       Đọc docs/quy-luat-xep-xe-phu-troi.md, ghi public/quy-luat-phu-troi.json (trợ lý hiển thị "Quy luật hiện hành").
//       Chạy lại mỗi khi docs đổi rồi commit file JSON (chỉ có quy luật, không có dữ liệu nhân viên).
//
//   node scripts/phu-troi-chatbot.mjs dong-bo [--tu-file <ghi-nhan.json>] [--thu-muc <dir>]
//       Kéo mọi ghi nhận trong Firestore (collection ghiNhanSapXe) về DataSapXe/ChatBotGhiNhan:
//         ghi-nhan.json      toàn bộ, dạng máy đọc
//         ghi-nhan.md        cho người đọc, đã chốt chưa áp dụng lên đầu
//         cho-ap-dung.json   chỉ các quy luật đã chốt, chưa áp dụng (lịch đối chiếu hằng ngày đọc file này)
//       Quyền đọc: token của `gcloud auth print-access-token` (hoặc biến FIRESTORE_TOKEN).
//       --tu-file: không gọi Firestore, đọc từ một file JSON đã có (thử nghiệm, chạy không mạng).
//
//   node scripts/phu-troi-chatbot.mjs da-ap-dung <mã> [--ghi-chu "commit abc, quy luật 9f"]
//       Sau khi đưa quy luật đã chốt vào code + docs: đánh dấu ghi nhận là "Đã áp dụng" trên Firestore.
//
// DataSapXe/ đã gitignore: không commit các file đồng bộ (có tên người ghi, có thể có tên nhân viên trong nội dung).
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import {
  GhiNhanSapXe,
  apDungGhiNhan,
  docQuyLuatTuMarkdown,
  ghiNhanSangMarkdown,
} from '../src/app/services/phu-troi-chatbot';

const PROJECT = process.env.FIREBASE_PROJECT || 'skyjoyweb-da255';
const COLLECTION = 'ghiNhanSapXe';
// Gốc repo: wrapper .mjs truyền vào (bản đóng gói chạy từ thư mục tạm).
const ROOT = path.resolve(process.env.PHU_TROI_ROOT || process.cwd());
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

function thamSo(ten: string): string | undefined {
  const i = process.argv.indexOf(ten);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

// ---------- Firestore REST: chuyển giá trị có kiểu <-> JS ----------
type FsValue = Record<string, any>;

export function tuFirestore(v: FsValue): any {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(tuFirestore);
  if ('mapValue' in v) return tuFieldsFirestore(v.mapValue.fields ?? {});
  return undefined;
}

function tuFieldsFirestore(fields: Record<string, FsValue>): Record<string, any> {
  const o: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) o[k] = tuFirestore(v);
  return o;
}

export function sangFirestore(x: any): FsValue {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === 'string') return { stringValue: x };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(sangFirestore) } };
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(x)) if (v !== undefined) fields[k] = sangFirestore(v);
  return { mapValue: { fields } };
}

function layToken(): string {
  if (process.env.FIRESTORE_TOKEN) return process.env.FIRESTORE_TOKEN;
  try {
    return execSync('gcloud auth print-access-token', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch {
    throw new Error('Không lấy được token: chạy `gcloud auth login` bằng tài khoản có quyền trên project Firebase, hoặc đặt FIRESTORE_TOKEN.');
  }
}

async function goi(url: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${layToken()}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Firestore ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function docTuFirestore(): Promise<GhiNhanSapXe[]> {
  const ds: GhiNhanSapXe[] = [];
  let pageToken = '';
  do {
    const url = `${BASE}/${COLLECTION}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const data = await goi(url);
    for (const d of data.documents ?? []) {
      ds.push({ ...(tuFieldsFirestore(d.fields ?? {}) as GhiNhanSapXe), id: String(d.name).split('/').pop() });
    }
    pageToken = data.nextPageToken ?? '';
  } while (pageToken);
  return ds;
}

// ---------- Lệnh ----------
function lenhQuyLuat(): void {
  const md = fs.readFileSync(path.join(ROOT, 'docs', 'quy-luat-xep-xe-phu-troi.md'), 'utf8');
  const quyLuat = docQuyLuatTuMarkdown(md);
  if (!quyLuat.length) throw new Error('Không đọc được quy luật nào từ docs (mục "## 1.")');
  const out = path.join(ROOT, 'public', 'quy-luat-phu-troi.json');
  const nguon = 'docs/quy-luat-xep-xe-phu-troi.md';
  fs.writeFileSync(out, JSON.stringify({ nguon, quyLuat }, null, 2) + '\n', 'utf8');
  console.log(`Đã ghi ${quyLuat.length} quy luật vào ${path.relative(ROOT, out)}`);
}

async function lenhDongBo(): Promise<void> {
  const tuFile = thamSo('--tu-file');
  const thuMuc = path.resolve(thamSo('--thu-muc') ?? path.join(ROOT, 'DataSapXe', 'ChatBotGhiNhan'));
  const ds: GhiNhanSapXe[] = tuFile ? JSON.parse(fs.readFileSync(tuFile, 'utf8')) : await docTuFirestore();
  ds.sort((a, b) => a.taoLuc.localeCompare(b.taoLuc));
  fs.mkdirSync(thuMuc, { recursive: true });
  const luc = new Date().toISOString();
  const choApDung = ds.filter(g => g.trangThai === 'da_chot');
  fs.writeFileSync(path.join(thuMuc, 'ghi-nhan.json'), JSON.stringify(ds, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(thuMuc, 'cho-ap-dung.json'), JSON.stringify(choApDung, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(thuMuc, 'ghi-nhan.md'), ghiNhanSangMarkdown(ds, luc), 'utf8');
  const dem = (tt: string) => ds.filter(g => g.trangThai === tt).length;
  console.log(
    `Đã đồng bộ ${ds.length} ghi nhận vào ${thuMuc}: ${dem('da_chot')} đã chốt chờ áp dụng, ` +
      `${dem('moi')} chờ quyết, ${dem('da_ap_dung')} đã áp dụng, ${dem('bo')} đã bỏ.`,
  );
}

async function lenhDaApDung(): Promise<void> {
  const id = process.argv[3];
  if (!id || id.startsWith('--')) throw new Error('Thiếu mã ghi nhận: da-ap-dung <mã> [--ghi-chu "..."]');
  const ghiChu = thamSo('--ghi-chu');
  const d = await goi(`${BASE}/${COLLECTION}/${encodeURIComponent(id)}`);
  const g = { ...(tuFieldsFirestore(d.fields ?? {}) as GhiNhanSapXe), id };
  const moi = apDungGhiNhan(g, 'lich-doi-chieu', new Date().toISOString(), ghiChu);
  const fields = ['trangThai', 'apDungLuc', 'lichSu'] as const;
  const mask = fields.map(f => `updateMask.fieldPaths=${f}`).join('&');
  const body = { fields: Object.fromEntries(fields.map(f => [f, sangFirestore(moi[f])])) };
  await goi(`${BASE}/${COLLECTION}/${encodeURIComponent(id)}?${mask}`, { method: 'PATCH', body: JSON.stringify(body) });
  console.log(`Đã đánh dấu ${id} là "Đã áp dụng".`);
}

async function main(): Promise<void> {
  const lenh = process.argv[2];
  if (lenh === 'quy-luat') return lenhQuyLuat();
  if (lenh === 'dong-bo') return lenhDongBo();
  if (lenh === 'da-ap-dung') return lenhDaApDung();
  console.log('Dùng: node scripts/phu-troi-chatbot.mjs quy-luat | dong-bo [--tu-file f.json] | da-ap-dung <mã> [--ghi-chu ".."]');
  process.exitCode = 1;
}

main().catch(e => {
  console.error(e?.message ?? e);
  process.exit(1);
});
