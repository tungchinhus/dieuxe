// Nối trợ lý sắp xe (web) với việc học quy luật trên máy chủ dự án.
//
// Mặc định chạy LOCAL: ghi nhận nằm trong DataSapXe/ChatBotGhiNhan (không dùng Firestore). Firebase giữ nguyên.
//
//   node scripts/phu-troi-chatbot.mjs phuc-vu [--cong 4320] [--kem-ng-serve [--cong-web 4201]]
//       Server local cho trợ lý ở bản dev (ng serve chuyển /api sang đây qua proxy.conf.json).
//       --kem-ng-serve: chạy luôn `ng serve` (một lệnh là thử được: npm run dev:tro-ly).
//
//   node scripts/phu-troi-chatbot.mjs da-ap-dung <mã> [--ghi-chu "quy luật 9f, PR 12"] [--firestore]
//       Sau khi đưa quy luật đã chốt vào code + docs: đánh dấu ghi nhận "Đã áp dụng".
//
//   node scripts/phu-troi-chatbot.mjs quy-luat
//       Đọc docs/quy-luat-xep-xe-phu-troi.md, ghi public/quy-luat-phu-troi.json (tab "Quy luật hiện hành" ở bản build).
//
//   node scripts/phu-troi-chatbot.mjs dong-bo [--tu-file <ghi-nhan.json>]
//       Chỉ khi dùng bản Firebase: kéo ghi nhận từ Firestore (collection ghiNhanSapXe) về thư mục local.
//       Quyền đọc: token `gcloud auth print-access-token` (hoặc biến FIRESTORE_TOKEN).
//
// Thư mục ghi nhận (đổi bằng --thu-muc hoặc biến CHATBOT_GHI_NHAN_DIR) chứa:
//   ghi-nhan.json      toàn bộ ghi nhận (nguồn dữ liệu của bản local)
//   ghi-nhan.md        cho người đọc, đã chốt chưa áp dụng lên đầu
//   cho-ap-dung.json   quy luật đã chốt, chưa áp dụng (lịch đối chiếu hằng ngày / Claude đọc file này)
// DataSapXe/ đã gitignore: không commit (có tên người ghi, nội dung có thể có tên nhân viên).
import { execSync, spawn } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';
import {
  GhiNhanSapXe,
  LoaiGhiNhan,
  apDungGhiNhan,
  boGhiNhan,
  chotGhiNhan,
  docQuyLuatTuMarkdown,
  ghiNhanSangMarkdown,
  nhanDangY,
  taoGhiNhan,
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

function thuMucGhiNhan(): string {
  return path.resolve(thamSo('--thu-muc') ?? process.env.CHATBOT_GHI_NHAN_DIR ?? path.join(ROOT, 'DataSapXe', 'ChatBotGhiNhan'));
}

// ---------- Kho local (file JSON) ----------
export function docKhoLocal(thuMuc: string): GhiNhanSapXe[] {
  const f = path.join(thuMuc, 'ghi-nhan.json');
  if (!fs.existsSync(f)) return [];
  const data = JSON.parse(fs.readFileSync(f, 'utf8'));
  return Array.isArray(data) ? data : [];
}

/** Ghi cả 3 file; ghi qua file tạm rồi đổi tên để không hỏng file khi đang ghi. */
export function ghiKhoLocal(thuMuc: string, ds: GhiNhanSapXe[]): void {
  fs.mkdirSync(thuMuc, { recursive: true });
  const sap = [...ds].sort((a, b) => a.taoLuc.localeCompare(b.taoLuc));
  const ghi = (ten: string, noiDung: string) => {
    const tam = path.join(thuMuc, `.${ten}.tmp`);
    fs.writeFileSync(tam, noiDung, 'utf8');
    fs.renameSync(tam, path.join(thuMuc, ten));
  };
  ghi('ghi-nhan.json', JSON.stringify(sap, null, 2) + '\n');
  ghi('cho-ap-dung.json', JSON.stringify(sap.filter(g => g.trangThai === 'da_chot'), null, 2) + '\n');
  ghi('ghi-nhan.md', ghiNhanSangMarkdown(sap, new Date().toISOString()));
}

function taoMa(luc: Date, ds: GhiNhanSapXe[]): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const goc = `${luc.getFullYear()}${p(luc.getMonth() + 1)}${p(luc.getDate())}-${p(luc.getHours())}${p(luc.getMinutes())}${p(luc.getSeconds())}`;
  let ma = goc;
  for (let i = 2; ds.some(g => g.id === ma); i++) ma = `${goc}-${i}`;
  return ma;
}

// ---------- Firestore REST (chỉ cho bản Firebase) ----------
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

// ---------- Server local ----------
function docQuyLuat() {
  const md = fs.readFileSync(path.join(ROOT, 'docs', 'quy-luat-xep-xe-phu-troi.md'), 'utf8');
  return docQuyLuatTuMarkdown(md);
}

function docBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let s = '';
    req.setEncoding('utf8');
    req.on('data', c => {
      s += c;
      if (s.length > 100_000) reject(new Error('Dữ liệu quá lớn'));
    });
    req.on('end', () => {
      try {
        resolve(s ? JSON.parse(s) : {});
      } catch {
        reject(new Error('JSON không hợp lệ'));
      }
    });
    req.on('error', reject);
  });
}

const LOAI_HOP_LE: LoaiGhiNhan[] = ['y_tuong', 'de_xuat', 'chot'];

/** Xử lý một yêu cầu API; tách riêng để test được không cần mở cổng. */
export function xuLyApi(
  thuMuc: string,
  method: string,
  url: string,
  body: any,
): { status: number; data: any } {
  const p = url.split('?')[0].replace(/\/+$/, '');
  if (method === 'GET' && p === '/api/quy-luat') return { status: 200, data: { quyLuat: docQuyLuat() } };
  if (method === 'GET' && p === '/api/ghi-nhan') {
    return { status: 200, data: docKhoLocal(thuMuc).sort((a, b) => b.taoLuc.localeCompare(a.taoLuc)) };
  }
  if (method === 'POST' && p === '/api/ghi-nhan') {
    const noiDung = String(body?.noiDung ?? '').trim();
    const loai = body?.loai as LoaiGhiNhan;
    if (!noiDung || noiDung.length > 4000) return { status: 400, data: { loi: 'Nội dung trống hoặc quá dài' } };
    if (!LOAI_HOP_LE.includes(loai)) return { status: 400, data: { loi: 'Loại không hợp lệ' } };
    const ds = docKhoLocal(thuMuc);
    const luc = new Date();
    const g = { ...taoGhiNhan(noiDung, loai, String(body?.nguoiGhi || 'không rõ'), luc.toISOString(), nhanDangY(noiDung)), id: taoMa(luc, ds) };
    ghiKhoLocal(thuMuc, [...ds, g]);
    return { status: 201, data: g };
  }
  const m = /^\/api\/ghi-nhan\/([^/]+)\/(chot|bo)$/.exec(p);
  if (method === 'POST' && m) {
    const ds = docKhoLocal(thuMuc);
    const i = ds.findIndex(g => g.id === decodeURIComponent(m[1]));
    if (i < 0) return { status: 404, data: { loi: 'Không thấy ghi nhận' } };
    const boi = String(body?.boi || 'không rõ');
    const ghiChu = body?.ghiChu ? String(body.ghiChu) : undefined;
    const luc = new Date().toISOString();
    try {
      ds[i] = m[2] === 'chot' ? chotGhiNhan(ds[i], boi, luc, ghiChu) : boGhiNhan(ds[i], boi, luc, ghiChu);
    } catch (e: any) {
      return { status: 409, data: { loi: e.message } };
    }
    ghiKhoLocal(thuMuc, ds);
    return { status: 200, data: ds[i] };
  }
  return { status: 404, data: { loi: 'Không có đường dẫn này' } };
}

function lenhPhucVu(): void {
  const cong = Number(thamSo('--cong') ?? process.env.CHATBOT_PORT ?? 4320);
  const thuMuc = thuMucGhiNhan();
  const server = http.createServer(async (req, res) => {
    let kq: { status: number; data: any };
    try {
      const body = req.method === 'POST' ? await docBody(req) : {};
      kq = xuLyApi(thuMuc, req.method ?? 'GET', req.url ?? '/', body);
    } catch (e: any) {
      kq = { status: 500, data: { loi: e?.message ?? String(e) } };
    }
    res.writeHead(kq.status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(kq.data));
    if (req.method === 'POST') console.log(`${new Date().toLocaleTimeString('vi-VN')} ${req.method} ${req.url} -> ${kq.status}`);
  });
  // Chỉ nghe trên máy này: không mở ra mạng LAN.
  server.listen(cong, '127.0.0.1', () => {
    console.log(`Trợ lý sắp xe (local): http://127.0.0.1:${cong}/api, ghi vào ${thuMuc}`);
  });
  if (process.argv.includes('--kem-ng-serve')) {
    const congWeb = thamSo('--cong-web');
    const ng = spawn(`npx ng serve${congWeb ? ` --port ${Number(congWeb)}` : ''}`, { cwd: ROOT, stdio: 'inherit', shell: true });
    const dung = () => {
      ng.kill();
      server.close();
      process.exit(0);
    };
    ng.on('exit', code => {
      server.close();
      process.exit(code ?? 0);
    });
    process.on('SIGINT', dung);
    process.on('SIGTERM', dung);
  }
}

// ---------- Các lệnh khác ----------
function lenhQuyLuat(): void {
  const quyLuat = docQuyLuat();
  if (!quyLuat.length) throw new Error('Không đọc được quy luật nào từ docs (mục "## 1.")');
  const out = path.join(ROOT, 'public', 'quy-luat-phu-troi.json');
  fs.writeFileSync(out, JSON.stringify({ nguon: 'docs/quy-luat-xep-xe-phu-troi.md', quyLuat }, null, 2) + '\n', 'utf8');
  console.log(`Đã ghi ${quyLuat.length} quy luật vào ${path.relative(ROOT, out)}`);
}

async function lenhDongBo(): Promise<void> {
  const tuFile = thamSo('--tu-file');
  const thuMuc = thuMucGhiNhan();
  const ds: GhiNhanSapXe[] = tuFile ? JSON.parse(fs.readFileSync(tuFile, 'utf8')) : await docTuFirestore();
  ghiKhoLocal(thuMuc, ds);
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
  const luc = new Date().toISOString();
  if (!process.argv.includes('--firestore')) {
    const thuMuc = thuMucGhiNhan();
    const ds = docKhoLocal(thuMuc);
    const i = ds.findIndex(g => g.id === id);
    if (i < 0) throw new Error(`Không thấy ghi nhận ${id} trong ${thuMuc}`);
    ds[i] = apDungGhiNhan(ds[i], 'lich-doi-chieu', luc, ghiChu);
    ghiKhoLocal(thuMuc, ds);
    console.log(`Đã đánh dấu ${id} là "Đã áp dụng" (local).`);
    return;
  }
  const d = await goi(`${BASE}/${COLLECTION}/${encodeURIComponent(id)}`);
  const g = { ...(tuFieldsFirestore(d.fields ?? {}) as GhiNhanSapXe), id };
  const moi = apDungGhiNhan(g, 'lich-doi-chieu', luc, ghiChu);
  const fields = ['trangThai', 'apDungLuc', 'lichSu'] as const;
  const mask = fields.map(f => `updateMask.fieldPaths=${f}`).join('&');
  const body = { fields: Object.fromEntries(fields.map(f => [f, sangFirestore(moi[f])])) };
  await goi(`${BASE}/${COLLECTION}/${encodeURIComponent(id)}?${mask}`, { method: 'PATCH', body: JSON.stringify(body) });
  console.log(`Đã đánh dấu ${id} là "Đã áp dụng" (Firestore).`);
}

async function main(): Promise<void> {
  const lenh = process.argv[2];
  if (lenh === 'phuc-vu') return lenhPhucVu();
  if (lenh === 'da-ap-dung') return lenhDaApDung();
  if (lenh === 'quy-luat') return lenhQuyLuat();
  if (lenh === 'dong-bo') return lenhDongBo();
  console.log(
    'Dùng: node scripts/phu-troi-chatbot.mjs phuc-vu [--kem-ng-serve] | da-ap-dung <mã> [--ghi-chu ".."] [--firestore] | quy-luat | dong-bo [--tu-file f.json]',
  );
  process.exitCode = 1;
}

main().catch(e => {
  console.error(e?.message ?? e);
  process.exit(1);
});
