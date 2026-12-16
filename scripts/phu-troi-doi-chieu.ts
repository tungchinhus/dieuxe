// Đối chiếu hằng ngày: phiếu PDF "DS PHỤ TRỘI dd.mm.pdf" (xếp tay, đã chốt, là kết quả đúng) với phiếu Excel do code
// local xuất ra cho cùng danh sách người, trên N ngày gần nhất (mặc định 5).
//   node scripts/phu-troi-doi-chieu.mjs [--days 5] [--dirs "DataSapXe/DSPT;D:\\DataDieuXe"]
// Danh sách người lấy từ chính PDF (họ tên + trạm), rồi đi đúng đường xuất Excel của app:
//   buildDefaultVehicleAssignments (gán xe tự động từ danh mục xe) → buildOvertimeBlocks (xếp xe) → buildOvertimeXlsx.
// Danh mục xe dùng bản giả lập DANH_MUC_XE bên dưới (app đọc từ Firestore; script chạy không cần mạng).
// Kết quả (có tên nhân viên, KHÔNG commit): exports/phu-troi-doi-chieu/ — thư mục này đã nằm trong .gitignore.
// Cần: python + pdfplumber.
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { buildDefaultVehicleAssignments } from '../src/app/services/phu-troi-default-assignment';
import { buildOvertimeXlsx } from '../src/app/services/phu-troi-excel-layout';
import { buildOvertimeBlocks, OvertimeRegistration } from '../src/app/services/phu-troi-overtime-blocks';
import { PHU_TROI_ROUTES } from '../src/app/services/phu-troi-station-zones';
import { PhuTroiVehiclePackingService } from '../src/app/services/phu-troi-vehicle-packing.service';
import { PhuTroiVehicleRouteSortService } from '../src/app/services/phu-troi-vehicle-route-sort.service';
import type { XeDuaDon } from '../src/app/models/vehicle.model';

/**
 * Danh mục xe giả lập cho từng ngày = các xe có trên phiếu PDF hôm đó (coi là xe có sẵn hôm đó) + một xe 45 chỗ
 * (danh mục thật có, code không được tự lấy). Biển số là xe công ty, không phải dữ liệu nhân viên.
 */
const XE_45: XeDuaDon = { MaXe: 'X45', LoaiXe: 'Xe 45 chỗ', BienSoXe: '60H29416' } as XeDuaDon;
function catalogOfDay(vehicles: ParsedPdf['vehicles']): XeDuaDon[] {
  const list = vehicles
    .filter(v => !/TAXI|T[ỰU]\s*T[ÚU]C/i.test(v.label))
    .map((v, i) => {
      const plate = /\b(\d{2}[A-Z]{1,2})\s*-?\s*(\d{3}\.?\d{2})\b/.exec(v.label);
      return {
        MaXe: `PDF${i + 1}`,
        LoaiXe: `Xe ${v.capacity + 1} chỗ`,
        BienSoXe: plate ? `${plate[1]}${plate[2].replace('.', '')}` : `PDF${i + 1}`,
      } as XeDuaDon;
    });
  return [...list, XE_45];
}

interface ParsedPdf {
  date: string | null;
  vehicles: { label: string; capacity: number; rows: { hoTen: string; tramXe: string; den?: string }[] }[];
}

interface Vehicle {
  label: string;
  capacity: number; // 0 = taxi
  names: string[];
}

export interface DayCheck {
  date: string; // dd/mm/yyyy
  pdf: string;
  people: number;
  /**
   * ĐÚNG = đúng người trên từng xe (đúng tuyến, chia nhóm đúng quy luật) và đúng số xe. Biển số, tài xế, loại xe
   * và thứ tự đón không tính (xe/tài xế là dữ liệu tạm, người dùng chốt 07/12/2026); khác thì chỉ ghi vào notes.
   */
  ok: boolean;
  /** Số xe và loại xe giống PDF (chỉ để tham khảo, không quyết định ĐÚNG/LỆCH). */
  fleetOk: boolean;
  /** Số người lên đúng xe (ghép xe theo trùng người nhiều nhất). */
  matched: number;
  /** Số xe đúng hẳn (đúng người và đúng thứ tự trạm). */
  exactVehicles: number;
  ours: string;
  theirs: string;
  /** Cùng đội xe như PDF thì code chia người đúng bao nhiêu (tách lỗi chọn xe khỏi lỗi chia người). */
  matchedSameFleet: number;
  /** Chỗ lệch làm ngày bị LỆCH. */
  issues: string[];
  /** Khác PDF nhưng không tính lỗi: loại xe, thứ tự đón. */
  notes: string[];
  excel: string;
}

const root = path.join(__dirname_(), '..');
function __dirname_(): string {
  // esbuild đóng gói ra thư mục tạm: lấy thư mục scripts từ biến môi trường do phu-troi-doi-chieu.mjs truyền vào.
  return process.env.PHU_TROI_SCRIPTS_DIR || process.cwd();
}

const args = process.argv.slice(2);
const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const days = Number(opt('--days') || 5);
const dirs = (opt('--dirs') || process.env.PHU_TROI_PDF_DIRS || [path.join(root, 'DataSapXe', 'DSPT'), path.join(root, 'datapdfs'), path.join(root, 'DataSapXe'), 'D:\\DataDieuXe'].join(';'))
  .split(';')
  .filter(Boolean);
const outDir = path.join(root, 'exports', 'phu-troi-doi-chieu');
const parsedDir = path.join(outDir, 'parsed');
fs.mkdirSync(parsedDir, { recursive: true });

const sort = new PhuTroiVehicleRouteSortService();
const packing = new PhuTroiVehiclePackingService(sort);

/** Ngày của phiếu từ tên file "DS PHỤ TRỘI dd.mm[.yyyy].pdf"; năm không ghi thì lấy năm gần nhất không vượt quá hôm nay. */
function dateOf(file: string, parsed: string | null): string | null {
  if (parsed) return parsed;
  const m = path.basename(file).match(/(\d{1,2})[.\-](\d{1,2})(?:[.\-](\d{2,4}))?\s*(?:\(\d+\))?\.pdf$/i);
  if (!m) return null;
  const now = new Date();
  let year = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : now.getFullYear();
  if (!m[3] && new Date(year, Number(m[2]) - 1, Number(m[1])) > now) year--;
  return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${year}`;
}
const dayKey = (date: string) => date.split('/').reverse().join('-');

// 1) Tìm PDF, mỗi ngày lấy một file (thư mục đứng trước được ưu tiên: DataSapXe/DSPT là nơi để phiếu người sắp xe đã chốt, từ 09/12/2026; datapdfs là chỗ cũ).
const byDate = new Map<string, string>();
for (const dir of dirs) {
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter(n => /^DS PH.*TR.*\.pdf$/i.test(n.normalize('NFC')))) {
    const file = path.join(dir, f);
    const date = dateOf(file, null);
    if (date && !byDate.has(date)) byDate.set(date, file);
  }
}
const recent = [...byDate.keys()].sort((a, b) => dayKey(a).localeCompare(dayKey(b))).slice(-days);

function parsePdf(file: string): ParsedPdf {
  const out = path.join(parsedDir, path.basename(file).replace(/\.pdf$/i, '.json'));
  const parser = path.join(root, 'scripts', 'phu-troi-pdf-parse.py');
  // Phiếu hoặc script đọc phiếu mới hơn thì đọc lại.
  const newest = Math.max(fs.statSync(file).mtimeMs, fs.statSync(parser).mtimeMs);
  const fresh = fs.existsSync(out) && fs.statSync(out).mtimeMs >= newest;
  if (!fresh) execFileSync('python', [parser, file, out], { stdio: 'pipe' });
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}

/** Tuyến của trạm theo "Lịch trình xe đưa rước" (tuyến đầu tiên có trạm); chỉ dùng để biết tuyến nào có người → gán xe. */
function routeOfStation(tramXe: string): string {
  const rank = sort.stationRank(tramXe);
  for (const [code, stops] of Object.entries(PHU_TROI_ROUTES)) {
    if (stops.some(stop => sort.stationRank(stop) === rank)) return code;
  }
  return 'Chưa phân tuyến';
}

function bestMatching(mine: string[][], theirs: string[][]): { total: number; pairs: number[] } {
  const n = Math.max(mine.length, theirs.length);
  const overlap = (a: string[] = [], b: string[] = []) => a.filter(x => b.includes(x)).length;
  const used = new Array(n).fill(false);
  const pairs = new Array(n).fill(-1);
  let best = { total: -1, pairs: [] as number[] };
  const search = (i: number, acc: number) => {
    if (i === n) {
      if (acc > best.total) best = { total: acc, pairs: pairs.slice() };
      return;
    }
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      used[j] = true;
      pairs[i] = j;
      search(i + 1, acc + overlap(mine[i], theirs[j]));
      used[j] = false;
    }
  };
  search(0, 0);
  return best;
}

/** Sức chứa khách theo dòng tuyến của khối Excel ("Xe: 29 chỗ - ..."); taxi = 0. */
function capOfHeader(header: string): number {
  if (/TUYẾN:\s*TAXI/i.test(header)) return 0;
  const seats = Number(/(?<!\d)0?(\d{1,2})\s*(?:chỗ|C)/i.exec(header.split('Xe:').pop() || '')?.[1] || 16);
  return seats === 45 ? 44 : seats === 29 ? 28 : seats === 7 ? 6 : 15;
}
const fleetText = (vs: Vehicle[]) => vs.map(v => (v.capacity === 0 ? `taxi:${v.names.length}` : `${v.capacity}:${v.names.length}`)).join(' / ');

function compare(mine: Vehicle[], theirs: Vehicle[], stationOf: Map<string, string>) {
  const { total, pairs } = bestMatching(
    mine.map(v => v.names),
    theirs.map(v => v.names)
  );
  const seq = (names: string[]) =>
    names
      .map(n => sort.stationName(stationOf.get(n) || ''))
      .filter((s, i, a) => i === 0 || a[i - 1] !== s)
      .join(' > ');
  const issues: string[] = [];
  const notes: string[] = [];
  let exact = 0;
  theirs.forEach((v, j) => {
    const i = pairs.indexOf(j);
    const ours = mine[i]?.names || [];
    const missing = v.names.filter(n => !ours.includes(n));
    const extra = ours.filter(n => !v.names.includes(n));
    const sameOrder = seq(ours) === seq(v.names);
    if (!missing.length && !extra.length && sameOrder) exact++;
    const tag = `xe PDF ${j + 1} (${v.capacity ? v.capacity + 1 + ' chỗ' : 'taxi'})`;
    if (missing.length) issues.push(`${tag} thiếu: ${missing.map(n => `${n} [${stationOf.get(n)}]`).join(', ')}`);
    if (extra.length) issues.push(`${tag} thừa: ${extra.map(n => `${n} [${stationOf.get(n)}]`).join(', ')}`);
    if (!missing.length && !extra.length && !sameOrder) notes.push(`${tag} khác thứ tự đón: code ${seq(ours)} | PDF ${seq(v.names)}`);
  });
  mine.forEach((v, i) => {
    if (pairs[i] >= theirs.length && v.names.length) issues.push(`xe thừa của code (${v.capacity ? v.capacity + 1 + ' chỗ' : 'taxi'}): ${v.names.length} người`);
  });
  return { total, exact, issues, notes };
}

const results: DayCheck[] = [];
/** Trạm và số người từng xe (không có tên), để đọc nhanh chỗ lệch. */
const detail: string[] = [];
for (const date of recent) {
  const file = byDate.get(date)!;
  const parsed = parsePdf(file);
  const theirs: Vehicle[] = parsed.vehicles
    .filter(v => !/T[ỰU]\s*T[ÚU]C/i.test(v.label))
    .map(v => ({ label: v.label, capacity: /TAXI/i.test(v.label) ? 0 : v.capacity, names: v.rows.map(r => r.hoTen) }));
  const people: OvertimeRegistration[] = parsed.vehicles.flatMap(v => v.rows.map(r => ({ hoTen: r.hoTen, tramXe: r.tramXe, thoiGianKetThuc: r.den })));
  const stationOf = new Map(people.map(p => [p.hoTen!, p.tramXe!]));

  // 2) Đúng đường xuất Excel của app.
  const groups = new Map<string, OvertimeRegistration[]>();
  for (const p of people) {
    const code = routeOfStation(p.tramXe || '');
    groups.set(code, [...(groups.get(code) || []), p]);
  }
  const routeGroups = [...groups.entries()].map(([routeName, registrations]) => ({ routeName, registrations }));
  const assignments = buildDefaultVehicleAssignments(routeGroups, catalogOfDay(parsed.vehicles));
  const blocks = buildOvertimeBlocks(routeGroups, assignments, packing, sort);
  const [d, m, y] = date.split('/');
  const excel = path.join(outDir, `PHU TROI CODE ${y}-${m}-${d}.xlsx`);
  fs.writeFileSync(excel, buildOvertimeXlsx('Danh Sach Phu Troi', `Ngày ${date}`, blocks));
  const mine: Vehicle[] = blocks
    .filter(b => !/TỰ TÚC/.test(b.header))
    .map(b => ({ label: b.header, capacity: capOfHeader(b.header), names: b.rows.map(r => r.hoTen) }));

  const cmp = compare(mine, theirs, stationOf);
  const capsKey = (vs: Vehicle[]) => vs.map(v => v.capacity).sort((a, b) => a - b).join(',');
  const fleetOk = capsKey(mine) === capsKey(theirs);

  // 2b) Như web: danh mục còn nhiều xe hơn phiếu, code tự chọn đội xe. Chỉ ghi chú, vì phiếu không cho biết xe nào bận.
  const extraCars = [15, 15, 15, 15, 15, 15, 15, 28].map(capacity => ({ label: '', capacity, rows: [] }));
  const webPlan = buildOvertimeBlocks(routeGroups, buildDefaultVehicleAssignments(routeGroups, catalogOfDay(extraCars)), packing, sort).map(b => ({
    label: b.header,
    capacity: capOfHeader(b.header),
    names: b.rows.map(r => r.hoTen),
  }));

  // 3) Cùng đội xe như PDF: chỉ đo phần chia người.
  const sameFleet = packing.planForFleet(
    people,
    theirs.filter(v => v.capacity).map((v, i) => ({ plate: `Xe ${i + 1}`, capacity: v.capacity, routes: [] }))
  );
  const sf = bestMatching(
    sameFleet.map(l => l.registrations.map(r => r.hoTen!)),
    theirs.map(v => v.names)
  );

  const total = theirs.reduce((n, v) => n + v.names.length, 0);
  const stationSeq = (names: string[]) => {
    const out: [string, number][] = [];
    for (const n of names) {
      const s = sort.stationName(stationOf.get(n) || '');
      if (out.length && out[out.length - 1][0] === s) out[out.length - 1][1]++;
      else out.push([s, 1]);
    }
    return `${names.length}: ` + out.map(([s, k]) => `${s} ${k}`).join(' > ');
  };
  detail.push(
    `### ${date}`,
    'PDF:',
    ...theirs.map(v => `- ${v.capacity ? v.capacity + 1 + ' chỗ' : 'taxi'} ${stationSeq(v.names)}`),
    'Code (Excel):',
    ...mine.map(v => `- ${v.capacity ? v.capacity + 1 + ' chỗ' : 'taxi'} ${stationSeq(v.names)}`),
    'Code với đúng đội xe của PDF:',
    ...sameFleet.map(l => `- ${l.isTaxi ? 'taxi' : 'xe'} ${stationSeq(l.registrations.map(r => r.hoTen!))}`),
    ''
  );
  const countOk = mine.filter(v => v.names.length).length === theirs.filter(v => v.names.length).length;
  const issues = [...(countOk ? [] : [`số xe khác: code ${fleetText(mine)} | PDF ${fleetText(theirs)}`]), ...cmp.issues];
  const notes = [...(fleetOk || !countOk ? [] : [`loại xe khác (không tính lỗi): code ${fleetText(mine)} | PDF ${fleetText(theirs)}`]), ...cmp.notes];
  const webFleet = capsKey(webPlan.filter(v => v.capacity > 6));
  if (webFleet !== capsKey(theirs.filter(v => v.capacity > 6))) notes.push(`danh mục đủ xe thì code chọn đội xe khác: ${fleetText(webPlan)} | PDF ${fleetText(theirs)}`);
  results.push({
    date,
    pdf: path.basename(file),
    people: total,
    ok: countOk && cmp.total === total && !cmp.issues.length,
    fleetOk,
    matched: cmp.total,
    exactVehicles: cmp.exact,
    ours: fleetText(mine),
    theirs: fleetText(theirs),
    matchedSameFleet: sf.total,
    issues,
    notes,
    excel,
  });
}

// 4) Báo cáo + chuỗi ngày đúng liên tiếp.
const statePath = path.join(outDir, 'state.json');
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
let streak = 0;
for (let i = results.length - 1; i >= 0 && results[i].ok; i--) streak++;
const readyToDeploy = results.length >= days && streak >= days;
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const lines = [
  `# Đối chiếu xếp xe phụ trội — chạy ngày ${today}`,
  '',
  `PDF đọc từ: ${dirs.join(' ; ')}`,
  `${results.length} ngày gần nhất có PDF: ${results.map(r => r.date).join(', ') || 'không có'}`,
  `Đúng liên tiếp (tính từ ngày mới nhất): **${streak}/${days}**${readyToDeploy ? ' → ĐỦ ĐIỀU KIỆN BÁO DEPLOY' : ''}`,
  '',
  'ĐÚNG = đúng người trên từng xe (đúng tuyến, chia đúng quy luật) và đúng số xe. Biển số, tài xế, loại xe, thứ tự đón không tính lỗi.',
  '',
  '| Ngày | Kết quả | Loại xe giống PDF | Người đúng xe | Xe đúng hẳn | Code (chỗ khách:người) | PDF | Cùng đội xe PDF |',
  '|---|---|---|---|---|---|---|---|',
  ...results.map(
    r =>
      `| ${r.date} | ${r.ok ? 'ĐÚNG' : 'LỆCH'} | ${r.fleetOk ? 'có' : 'không'} | ${r.matched}/${r.people} | ${r.exactVehicles} | ${r.ours} | ${r.theirs} | ${r.matchedSameFleet}/${r.people} |`
  ),
  '',
  '## Chỗ lệch',
  ...results.filter(r => r.issues.length).flatMap(r => [`### ${r.date}`, ...r.issues.map(i => `- ${i}`)]),
  '',
  '## Khác PDF nhưng không tính lỗi',
  ...results.filter(r => r.notes.length).flatMap(r => [`### ${r.date}`, ...r.notes.map(i => `- ${i}`)]),
  '',
  '## Trạm từng xe',
  ...detail,
];
const report = path.join(outDir, `${today}.md`);
fs.writeFileSync(report, lines.join('\n'));
fs.writeFileSync(path.join(outDir, 'last.json'), JSON.stringify({ today, streak, days, readyToDeploy, results }, null, 2));
fs.writeFileSync(statePath, JSON.stringify({ ...state, lastRun: today, streak, readyToDeploy }, null, 2));

for (const r of results) {
  console.log(`${r.date}  ${r.ok ? 'ĐÚNG' : 'LỆCH'}  đội xe ${r.fleetOk ? 'đúng' : 'sai'}  người ${r.matched}/${r.people}  xe đúng hẳn ${r.exactVehicles}  (code ${r.ours} | PDF ${r.theirs})  cùng đội xe: ${r.matchedSameFleet}/${r.people}`);
  r.issues.forEach(i => console.log(`      - ${i}`));
  r.notes.forEach(i => console.log(`      (ghi chú) ${i}`));
}
console.log(`Đúng liên tiếp: ${streak}/${days}${readyToDeploy ? '  → ĐỦ ĐIỀU KIỆN BÁO DEPLOY' : ''}`);
console.log(`Báo cáo: ${report}`);
process.exitCode = readyToDeploy ? 0 : results.every(r => r.ok) ? 0 : 2;
