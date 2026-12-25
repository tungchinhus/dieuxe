import * as XLSX from 'xlsx';
import { canonicalStationKey, foldPhuTroiText } from './phu-troi-station-zones';
import { parseTime, validateRegistrationSheet } from './excel-import-sanitize';

/**
 * Đọc danh sách đăng ký đi làm thứ 7, chủ nhật của các phòng ban. Mỗi phòng một bố cục: có file mỗi ngày một file, có
 * file hai sheet ("HC T7" / "HC CN", "thứ bảy" / "chủ nhật"), có file kèm sheet phụ (Đi ca, Tram xe-dt, trình ký).
 */
export type WeekendDay = 'T7' | 'CN';

export interface WeekendPerson {
  hoTen: string;
  tramXe: string;
  dienThoai: string;
  tu: string;
  den: string;
  maNhanVien: string;
  /** Tên file, để biết người này do phòng nào gửi. */
  nguon: string;
}

export interface WeekendSheet {
  name: string;
  rows: unknown[][];
  /** Ô gộp, tính theo dòng và cột của rows. */
  merges?: { s: { r: number; c: number }; e: { r: number; c: number } }[];
}

export interface WeekendFileReport {
  fileName: string;
  counts: Record<WeekendDay, number>;
  /** Sheet không lấy và lý do. */
  skipped: string[];
  /** Chỗ người điều xe nên xem lại. */
  warnings: string[];
}

export interface WeekendImport {
  people: Record<WeekendDay, WeekendPerson[]>;
  reports: WeekendFileReport[];
}

/** Đọc các sheet của một file Excel; ô kiểu ngày hiện theo dd/mm/yyyy để nhận được ngày trên phiếu. */
export function readWeekendWorkbook(data: Uint8Array): WeekendSheet[] {
  const workbook = XLSX.read(data, { type: 'array', cellDates: true, dateNF: 'dd/mm/yyyy' });
  return workbook.SheetNames.map(name => {
    const sheet = workbook.Sheets[name];
    const { s: start } = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
    const shift = ({ r, c }: { r: number; c: number }) => ({ r: r - start.r, c: c - start.c });
    return {
      name,
      rows: XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false, dateNF: 'dd/mm/yyyy' }) as unknown[][],
      merges: (sheet['!merges'] || []).map(({ s, e }) => ({ s: shift(s), e: shift(e) })),
    };
  });
}

/** Giờ làm hành chánh ngày thứ 7, chủ nhật (giống nhau trên mọi phiếu mẫu). */
export const WEEKEND_START = '07:30';
export const WEEKEND_END = '15:45';

const DAY_LABEL: Record<WeekendDay, string> = { T7: 'thứ 7', CN: 'chủ nhật' };
const pad = (n: number) => String(n).padStart(2, '0');
const dateKey = (d: number, m: number, y: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Thứ 7 của cuối tuần chứa ngày cho trước; ngày thường thì lấy thứ 7 sắp tới, chủ nhật thì lấy hôm trước. */
export function saturdayOf(date: Date): Date {
  const shift = date.getDay() === 0 ? -1 : 6 - date.getDay();
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + shift);
}

export function dateOfDay(saturday: Date, day: WeekendDay): Date {
  return new Date(saturday.getFullYear(), saturday.getMonth(), saturday.getDate() + (day === 'CN' ? 1 : 0));
}

/** Các ngày ghi trong chuỗi: "Ngày 26 tháng 12 năm 2026", "26/12/2026", "26-12-2026". */
function datesIn(text: string): string[] {
  const found = text.matchAll(/(\d{1,2})\s*(?:tháng|[/.-])\s*(\d{1,2})\s*(?:năm|[/.-])\s*(\d{4})/giu);
  return [...found].filter(m => +m[1] > 0 && +m[2] > 0).map(m => dateKey(+m[1], +m[2], +m[3]));
}

/** Thứ 7 / chủ nhật ghi bằng chữ; ghi cả hai (tên file "T7,CN") thì không kết luận được. */
function dayIn(text: string): WeekendDay | null {
  const folded = foldPhuTroiText(text);
  const t7 = /\bt7\b|\bthu ?(7|bay)\b/.test(folded);
  const cn = /\bcn\b|\bchu ?nhat\b/.test(folded);
  return t7 === cn ? null : t7 ? 'T7' : 'CN';
}

interface Section {
  day: WeekendDay;
  rows: unknown[][];
  /** Số dòng đã cắt ở đầu sheet, để báo đúng số dòng của file. */
  offset: number;
}

interface SheetSplit {
  sections: Section[];
  warning?: string;
  skipped?: string;
}

const cellsOf = (row: unknown[] | undefined) => (row || []).map(cell => String(cell ?? '').trim());
/** Dòng của một người: ô đầu là số thứ tự, kèm ít nhất hai ô khác. */
const isPersonRow = (row: unknown[] | undefined) => {
  const cells = cellsOf(row).filter(Boolean);
  return /^\d{1,3}$/.test(cells[0] || '') && cells.length > 2;
};
const nameColumn = (row: unknown[] | undefined) => cellsOf(row).findIndex(cell => /^ho( va)? ten\b/.test(foldPhuTroiText(cell)));
/** Có tên người, không phải phiếu trống chỉ điền sẵn số thứ tự, giờ và nội dung công việc. */
const hasPeople = (rows: unknown[][]) => {
  const name = nameColumn(rows.find(row => nameColumn(row) >= 0));
  return rows.some(row => isPersonRow(row) && (name < 0 || /\p{L}/u.test(cellsOf(row)[name] || '')));
};

/** Ô trạm, giờ gộp dọc cho nhiều người: file chỉ ghi giá trị ở dòng đầu, chép xuống cho những người còn lại. */
function fillMerged({ rows, merges }: WeekendSheet): unknown[][] {
  const header = rows.findIndex(row => nameColumn(row) >= 0);
  const name = nameColumn(rows[header]);
  const filled = rows.map(row => [...(row || [])]);
  for (const { s, e } of merges || []) {
    if (header < 0 || s.r <= header || s.c <= name) continue;
    for (let r = s.r + 1; r <= e.r; r++) if (cellsOf(filled[r])[name]) filled[r][s.c] = filled[s.r][s.c];
  }
  return filled;
}

/** Tách sheet theo ngày ghi ở các dòng tiêu đề (ngày trong dòng của từng người chỉ là ghi chú). */
function splitByDay(name: string, rows: unknown[][], saturday: Date): SheetSplit {
  const sunday = dateOfDay(saturday, 'CN');
  const keyOf = (d: Date) => dateKey(d.getDate(), d.getMonth() + 1, d.getFullYear());
  const titles = rows.map(row => (isPersonRow(row) ? '' : cellsOf(row).join(' ')));
  const whole = (day: WeekendDay): Section[] => [{ day, rows, offset: 0 }];
  const named = dayIn(name);

  const marks: { day: WeekendDay; row: number }[] = [];
  let bothDays = false;
  titles.forEach((text, row) => {
    const dates = datesIn(text);
    const cn = dates.includes(keyOf(sunday));
    // "26-27/12/2026", "26/12 và 27/12/2026": một dòng ghi cả hai ngày.
    const joined = text.match(/(\d{1,2})(?:\s*[/.-]\s*\d{1,2})?\s*(?:[-–,+&]|và)\s*(?:ngày\s*)?\d{1,2}\s*(?:tháng|[/.-])\s*\d{1,2}\s*(?:năm|[/.-])\s*\d{4}/iu);
    const t7 = dates.includes(keyOf(saturday)) || (cn && !!joined && +joined[1] === saturday.getDate());
    if (t7 && cn) bothDays = true;
    else if ((t7 || cn) && marks[marks.length - 1]?.day !== (t7 ? 'T7' : 'CN')) marks.push({ day: t7 ? 'T7' : 'CN', row });
  });

  // Một sheet ghi cả hai ngày (sheet "trình ký"): mỗi ngày một đoạn, đoạn không có tiêu đề cột thì dùng tiêu đề đầu tiên.
  if (new Set(marks.map(m => m.day)).size > 1) {
    const header = rows.findIndex(row => nameColumn(row) >= 0);
    const headerEnd = isPersonRow(rows[header + 1]) ? header : header + 1;
    return {
      sections: marks.map(({ day, row: start }, i) => {
        const end = marks[i + 1]?.row ?? rows.length;
        const ownHeader = rows.slice(start, end).some(row => nameColumn(row) >= 0);
        if (ownHeader) return { day, rows: rows.slice(start, end), offset: start };
        const kept = rows.map((row, r) => ((r > start && r < end) || (r >= header && r <= headerEnd && r !== start) ? row : []));
        return { day, rows: kept, offset: 0 };
      }),
    };
  }
  if (marks.length) {
    const day = marks[0].day;
    const conflict = named && named !== day;
    return {
      sections: whole(day),
      warning: conflict ? `tên sheet là ${DAY_LABEL[named]} nhưng ngày trên phiếu là ${DAY_LABEL[day]}; đã xếp vào ${DAY_LABEL[day]}` : undefined,
    };
  }

  // Không có ngày đúng (để trống "Ngày 00", hoặc quên sửa ngày): dựa vào tên sheet, rồi tiêu đề.
  const title = titles.slice(0, 8).join(' ');
  const day = named ?? dayIn(title);
  if (bothDays && !named) return { sections: [], warning: 'một dòng ghi cả thứ 7 và chủ nhật, không biết ai đi ngày nào nên CHƯA LẤY; tách mỗi ngày một sheet rồi chọn lại file' };
  // Ngày trong tuần này có thể chỉ là ngày ký; xa hơn là phiếu của tuần khác còn sót trong file.
  const monday = new Date(saturday.getFullYear(), saturday.getMonth(), saturday.getDate() - 5);
  const dates = datesIn(title);
  if (dates.length && dates.every(d => d < keyOf(monday) || d > keyOf(sunday))) {
    const reason = `ngày ${dates[0].split('-').reverse().join('/')} không thuộc cuối tuần đang chọn`;
    return day ? { sections: [], warning: `${reason} nên CHƯA LẤY` } : { sections: [], skipped: reason };
  }
  if (!day) return { sections: [], skipped: 'không ghi thứ 7 hay chủ nhật' };
  return {
    sections: whole(day),
    warning: bothDays ? undefined : `ngày trên phiếu không khớp cuối tuần đang chọn, đã xếp vào ${DAY_LABEL[day]}`,
  };
}

/** Gộp danh sách của tất cả các file cho cuối tuần bắt đầu từ thứ 7 đã chọn. */
export function importWeekendFiles(files: { fileName: string; sheets: WeekendSheet[] }[], saturday: Date): WeekendImport {
  const people: Record<WeekendDay, WeekendPerson[]> = { T7: [], CN: [] };
  const reports: WeekendFileReport[] = [];

  for (const file of files) {
    const report: WeekendFileReport = { fileName: file.fileName, counts: { T7: 0, CN: 0 }, skipped: [], warnings: [] };
    reports.push(report);
    for (const sheet of file.sheets) {
      const at = `Sheet "${sheet.name}": `;
      const { sections, warning, skipped } = splitByDay(sheet.name, fillMerged(sheet), saturday);
      if (warning && (!sections.length || sections.some(s => hasPeople(s.rows)))) report.warnings.push(at + warning);
      if (skipped) report.skipped.push(at + skipped);

      for (const { day, rows, offset } of sections) {
        const parsed = validateRegistrationSheet(rows);
        const warn = (text: string) =>
          report.warnings.push(at + text.replace(/^Dòng (\d+)/, (_, n) => `Dòng ${+n + offset}`));
        if (!parsed.rows.length) {
          if (hasPeople(rows)) parsed.errors.forEach(error => warn(`${error} CHƯA LẤY danh sách ${DAY_LABEL[day]}.`));
          else report.skipped.push(`${at}không có người đăng ký ${DAY_LABEL[day]}`);
          continue;
        }
        parsed.warnings.forEach(warn);
        // Người cuối danh sách thiếu trạm, SĐT và giờ: bộ đọc coi là chữ ký và bỏ im lặng.
        const { stt, hoTen } = parsed.columns!;
        rows.forEach((row, r) => {
          const cells = cellsOf(row);
          if (r <= parsed.headerRowIndex || !/^\d{1,3}$/.test(cells[stt] || '') || !/\p{L}/u.test(cells[hoTen] || '')) return;
          if (parsed.rows.some(p => p.rowIndex === r) || parsed.warnings.some(w => w.startsWith(`Dòng ${r + 1}:`) || w.startsWith(`Dòng ${r + 1} `))) return;
          warn(`Dòng ${r + 1} (${cells[hoTen]}): thiếu trạm xe → bỏ qua dòng này.`);
        });

        // Cùng tên, cùng trạm ở sheet khác là một người ghi hai lần; trong cùng một sheet thì là hai người trùng tên.
        const before = [...people[day]];
        const repeated: string[] = [];
        for (const row of parsed.rows) {
          const sameName = before.filter(
            p =>
              foldPhuTroiText(p.hoTen) === foldPhuTroiText(row.hoTen) &&
              !(p.maNhanVien && row.maNhanVien && p.maNhanVien !== row.maNhanVien)
          );
          if (sameName.some(p => canonicalStationKey(p.tramXe) === canonicalStationKey(row.tramXe))) {
            repeated.push(row.hoTen);
            continue;
          }
          if (sameName.length) {
            warn(`${row.hoTen} (${DAY_LABEL[day]}) trùng tên với người đi trạm "${sameName[0].tramXe}" trong file "${sameName[0].nguon}", đang tính là hai người`);
          }
          const tu = row.tu || WEEKEND_START;
          const den = row.den || (isDayShift({ tu }) ? WEEKEND_END : '');
          if (!row.tu && row.den && row.den !== WEEKEND_END) warn(`${row.hoTen} chỉ đọc được giờ về ${row.den}, giờ vào tạm lấy ${WEEKEND_START}`);
          people[day].push({
            hoTen: row.hoTen,
            tramXe: row.tramXe,
            dienThoai: row.dienThoai,
            tu,
            den,
            maNhanVien: row.maNhanVien,
            nguon: file.fileName,
          });
          report.counts[day]++;
        }
        if (repeated.length) {
          const line = `${at}${repeated.length} người ${DAY_LABEL[day]} đã có ở sheet hoặc file khác, chỉ tính một lần: ${repeated.join(', ')}`;
          // Trùng cả sheet là bản chép (sheet "trình ký"); chỉ trùng vài người thì có thể là hai người trùng tên.
          (repeated.length === parsed.rows.length ? report.skipped : report.warnings).push(line);
        }
      }
    }
    // Cả file không lấy được ai: đưa lý do ra ngoài để không bỏ sót một phòng.
    if (!report.counts.T7 && !report.counts.CN) {
      report.warnings.push(...report.skipped, 'Chưa lấy được người nào từ file này.');
      report.skipped = [];
    }
  }
  return { people, reports };
}

/** Làm giờ hành chánh (vào khoảng 7:00–8:00); còn lại là đi ca. */
export function isDayShift(person: Pick<WeekendPerson, 'tu'>): boolean {
  const start = parseTime(person.tu);
  return start >= '07:00' && start <= '08:00';
}
