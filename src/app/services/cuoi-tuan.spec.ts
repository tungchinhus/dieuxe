import * as XLSX from 'xlsx';
import { importWeekendFiles, readWeekendWorkbook, isDayShift, saturdayOf, WeekendPerson } from './cuoi-tuan-import';
import { assignWeekendVehicles, buildWeekendBlocks, planWeekendDay, sortTrip, WEEKEND_ROUTES, weekendVehicles } from './cuoi-tuan-xep-xe';
import { PHU_TROI_STATION_ORDER } from './phu-troi-station-zones';

const SATURDAY = new Date(2026, 11, 26);
const HEAD = ['STT', 'Họ tên', 'Trạm xe', 'SĐT', 'Thời gian làm việc', ''];
const TIMES = ['', '', '', '', '07h30', '15h45'];
const row = (n: number, name: string, station: string, tu = '7h30', den = '15h45') => [n, name, station, '', tu, den];
const sheet = (name: string, title: string[], ...people: unknown[][]) => ({
  name,
  rows: [...title.map(t => [t]), HEAD, TIMES, ...people],
});
const person = (hoTen: string, tramXe: string, tu = '07:30', den = '15:45'): WeekendPerson => ({
  hoTen, tramXe, dienThoai: '', tu, den, maNhanVien: '', nguon: 'a.xlsx',
});
const crowd = (station: string, count: number) => Array.from({ length: count }, (_, i) => person(`Người ${station} ${i}`, station));
const read = (...sheets: ReturnType<typeof sheet>[]) => importWeekendFiles([{ fileName: 'a.xlsx', sheets }], SATURDAY);

describe('Nhập danh sách đi làm thứ 7, chủ nhật', () => {
  it('lấy thứ 7 của cuối tuần chứa ngày đang xét', () => {
    for (const day of [21, 25, 26, 27]) expect(saturdayOf(new Date(2026, 11, day)).getDate()).toBe(26);
    expect(saturdayOf(new Date(2026, 11, 28)).getMonth()).toBe(0);
  });

  it('chia sheet theo ngày trên phiếu, không nhầm ngày ký', () => {
    const { people } = read(
      sheet('HC T7', ['Đồng Nai, ngày 25 tháng 12 năm 2026', 'Ngày 26 tháng 12 năm 2026'], row(1, 'Trần An', 'RMK')),
      sheet('Sheet1', ['CN, ngày 27/12/2026'], row(1, 'Lê Bình', 'BV 7B'))
    );
    expect(people.T7.map(p => p.hoTen)).toEqual(['Trần An']);
    expect(people.CN.map(p => p.hoTen)).toEqual(['Lê Bình']);
  });

  it('bỏ sheet của ngày khác và sheet phụ, nêu lý do', () => {
    const { people, reports } = read(
      sheet('T7', ['Ngày 26/12/2026'], row(1, 'Võ Cường', 'RMK')),
      sheet('đi làm ngày lễ', ['Thứ 3 - Ngày 24 tháng 11 năm 2026'], row(1, 'Trần An', 'RMK')),
      sheet('Đi ca', [], row(1, 'Nguyễn Văn A', 'Bà Chiểu'))
    );
    expect(people.T7.length + people.CN.length).toBe(1);
    expect(reports[0].skipped[0]).toContain('24/11/2026');
    expect(reports[0].skipped.length).toBe(2);
  });

  it('ngày trên phiếu ghi sai thì dựa vào tên sheet và cảnh báo', () => {
    const { people, reports } = read(sheet('HC CN', ['Ngày 00 tháng 12 năm 2026'], row(1, 'Lê Bình', 'BV 7B')));
    expect(people.CN.length).toBe(1);
    expect(reports[0].warnings[0]).toContain('không khớp');
  });

  it('sheet "trình ký" gộp hai ngày: tách theo ngày và không tính trùng người đã có ở sheet riêng', () => {
    const both = {
      name: 'trình ký',
      rows: [HEAD, TIMES, ['', 'Thứ 7 - Ngày 26 tháng 12 năm 2026'], row(1, 'Trần An', 'RMK'),
        ['', 'Chủ nhật - Ngày 27 tháng 12 năm 2026'], row(1, 'Trần An', 'RMK'), row(2, 'Lê Bình', 'BV 7B')],
    };
    const { people } = read(sheet('T7', ['Ngày 26 tháng 12 năm 2026'], row(1, 'Trần An', 'RMK')), both);
    expect(people.T7.length).toBe(1);
    expect(people.CN.map(p => p.hoTen)).toEqual(['Trần An', 'Lê Bình']);
  });

  it('hai người trùng tên trong cùng một sheet vẫn là hai người', () => {
    const { people } = read(sheet('T7', ['Ngày 26 tháng 12 năm 2026'], row(1, 'Trần An', 'Tự túc'), row(2, 'Trần An', 'Tự túc')));
    expect(people.T7.length).toBe(2);
  });

  const T7 = 'Ngày 26 tháng 12 năm 2026';
  const names = (list: WeekendPerson[]) => list.map(p => p.hoTen);

  it('một dòng ghi cả hai ngày thì không tự chọn ngày, báo chưa lấy', () => {
    for (const title of ['Ngày 26-27/12/2026', 'Ngày 26/12 và 27/12/2026', 'Ngày 26/12/2026 và 27/12/2026']) {
      const { people, reports } = read(sheet('Sheet1', [title], row(1, 'Trần An', 'RMK')));
      expect(people.T7.length + people.CN.length).toBe(0);
      expect(reports[0].warnings[0]).toContain('CHƯA LẤY');
      expect(read(sheet('HC T7', [title], row(1, 'Trần An', 'RMK'))).people.T7.length).toBe(1);
    }
  });

  it('ngày ghi trong dòng của một người chỉ là ghi chú', () => {
    const { people } = read(sheet('T7', [T7], row(1, 'Trần An', 'RMK'), [...row(2, 'Lê Bình', 'RMK'), 'bù 27/12/2026'], row(3, 'Võ Cường', 'RMK')));
    expect([people.T7.length, people.CN.length]).toEqual([3, 0]);
  });

  it('đoạn chủ nhật không có tiêu đề cột thì dùng tiêu đề của đoạn thứ 7', () => {
    const rows = [[T7], HEAD, TIMES, row(1, 'Trần An', 'RMK'), ['Ngày 27 tháng 12 năm 2026'], row(1, 'Lê Bình', 'BV 7B')];
    const { people } = read({ name: 'Sheet1', rows });
    expect([names(people.T7), names(people.CN)]).toEqual([['Trần An'], ['Lê Bình']]);
  });

  it('người đầu danh sách tự túc hoặc họ Từ không bị coi là dòng Từ/Đến', () => {
    const head = ['STT', 'Họ tên', 'Trạm xe', 'SĐT', 'Từ', 'Đến'];
    for (const first of [row(1, 'Trần An', 'Tự túc'), row(1, 'Từ An', 'RMK')]) {
      const { people } = read({ name: 'T7', rows: [[T7], head, first, row(2, 'Lê Bình', 'RMK')] });
      expect(people.T7.length).toBe(2);
    }
  });

  it('báo khi tên sheet trái ngày trên phiếu, khi trùng người, khi trùng tên khác trạm', () => {
    const { reports } = read(
      sheet('HC T7', [T7], row(1, 'Trần An', 'RMK'), row(2, 'Lê Bình', 'RMK')),
      sheet('HC CN', [T7], row(1, 'Trần An', 'RMK'), row(2, 'Lê Bình', 'BV 7B'), row(3, 'Võ Cường', 'RMK'))
    );
    const text = reports[0].warnings.join('|');
    for (const part of ['tên sheet là chủ nhật', 'chỉ tính một lần: Trần An', 'Lê Bình (thứ 7) trùng tên']) expect(text).toContain(part);
  });

  it('phiếu tuần trước còn sót không được cộng vào', () => {
    const { people, reports } = read(sheet('T7', [T7], row(1, 'Trần An', 'RMK')), sheet('T7 cũ', ['Ngày 19/12/2026'], row(1, 'Lê Bình', 'RMK')));
    expect(names(people.T7)).toEqual(['Trần An']);
    expect(reports[0].warnings[0]).toContain('19/12/2026');
  });

  it('không đọc được cột trạm, người cuối thiếu trạm, file không có ai: đều cảnh báo', () => {
    const odd = { name: 'T7', rows: [[T7], ['STT', 'Họ tên', 'Lên xe ở', 'SĐT'], TIMES, row(1, 'Trần An', 'RMK')] };
    expect(read(odd).reports[0].warnings.join()).toContain('Trạm xe');
    const last = read(sheet('T7', [T7], row(1, 'Trần An', 'RMK'), [2, 'Lê Bình', '', '', '', '']));
    expect(last.reports[0].warnings.join()).toContain('Dòng 5 (Lê Bình)');
    expect(read(sheet('Đi ca', [], row(1, 'Trần An', 'RMK'))).reports[0].warnings.length).toBe(2);
  });

  it('phiếu trống chỉ điền sẵn số thứ tự và giờ thì không cảnh báo', () => {
    const { reports } = read(sheet('T7', [T7], row(1, 'Trần An', 'RMK')), sheet('HC CN', ['Ngày 00/12/2026'], [...row(1, '', ''), 'Hoàn thiện hồ sơ'], row(2, '', '')));
    expect(reports[0].warnings).toEqual([]);
    expect(reports[0].skipped.length).toBe(1);
  });

  it('giờ không đọc được dùng giờ mặc định của riêng ô đó', () => {
    const { people } = read(sheet('T7', [T7], row(1, 'Trần An', 'RMK', '7g30'), row(2, 'Lê Bình', 'RMK', '14h00', '')));
    expect(people.T7.map(p => [p.tu, p.den])).toEqual([['07:30', '15:45'], ['14:00', '']]);
  });

  it('đọc file Excel thật: ô kiểu ngày và ô giờ gộp cho nhiều người', () => {
    const ws = XLSX.utils.aoa_to_sheet([[], ['', new Date(2026, 11, 27)], ['', ...HEAD], ['', ...TIMES],
      ['', ...row(1, 'Trần An', 'RMK', '14h00', '22h00')], ['', 2, 'Lê Bình', '', '', '', '']], { cellDates: true });
    ws['!ref'] = 'B2:H6';
    ws['!merges'] = [3, 5, 6].map(c => ({ s: { r: 4, c }, e: { r: 5, c } }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const sheets = readWeekendWorkbook(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })));
    const { people } = importWeekendFiles([{ fileName: 'a.xlsx', sheets }], SATURDAY);
    expect(people.CN.map(p => [p.hoTen, p.tramXe, p.tu, p.den])).toEqual([['Trần An', 'RMK', '14:00', '22:00'], ['Lê Bình', 'RMK', '14:00', '22:00']]);
  });

  it('phân biệt giờ hành chánh và đi ca', () => {
    expect(isDayShift({ tu: '07:30' })).toBeTrue();
    for (const tu of ['06:00', '14:00', '22:00', '17:00', '']) expect(isDayShift({ tu })).toBeFalse();
  });
});

describe('Xếp xe thứ 7, chủ nhật', () => {
  it('mọi trạm trong bảng tuyến đều có trong danh mục trạm', () => {
    for (const stops of Object.values(WEEKEND_ROUTES)) for (const stop of stops) expect(PHU_TROI_STATION_ORDER).toContain(stop);
  });

  it('không bỏ sót ai: tự túc, đi ca, trạm lạ để riêng', () => {
    const people = [
      ...crowd('Bà Chiểu', 3), person('A', 'Tự túc'), person('B', 'BV Đồng Nai', '14:00', '22:00'), person('C', 'Chợ Long Khánh'),
    ];
    const plan = planWeekendDay(people);
    expect(plan.trips.map(t => [t.route, t.riders.length])).toEqual([['HCM03', 3]]);
    expect([plan.selfCommute.length, plan.shift.length, plan.unknown.length]).toEqual([1, 1, 1]);
    expect(buildWeekendBlocks(plan).reduce((n, b) => n + b.rows.length, 0)).toBe(people.length);
  });

  it('trạm chung lấp ghế trống thay vì mở thêm tuyến, và đi nguyên trạm', () => {
    const plan = planWeekendDay([...crowd('BV Hòa Hảo', 5), ...crowd('Ngã 4 Thủ Đức', 8)]);
    expect(plan.trips.map(t => [t.route, t.riders.length])).toEqual([['HCM01', 13]]);
  });

  it('thứ 7 26/12/2026: 112 người giờ hành chánh đi 7 chuyến, chỉ hai chuyến cần xe 29 chỗ', () => {
    const counts: [string, number][] = [
      ['Phước Tân', 6], ['Ngã 3 Bến Gỗ', 3], ['Ngã 3 Long Bình Tân', 3], ['Ngã 4 Vũng Tàu (Ajinomoto)', 3], ['Ngã 4 Thủ Đức', 14],
      ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1], ['Đinh Tiên Hoàng-ĐBP', 1], ['Hai Bà Trưng-ĐBP', 2], ['Bà Chiểu', 2],
      ['Chợ Gò Vấp', 6], ['BV Hòa Hảo', 3], ['Cổng 11', 2], ['Công viên Tam Hiệp', 5], ['BV Đồng Nai', 5], ['Nhà trẻ Hoa Sen', 1],
      ['BV 7B', 11], ['BV Tâm Hồng Phước', 8], ['Giáo xứ Lộc Lâm', 1], ['Ngã 3 An Bình', 5], ['Trường Tiểu học An Bình', 5],
      ['UBND P.Bình Đa', 2], ['Đầu đường Trần Quốc Toản', 2], ['Chùa Long Quang Tự', 4], ['Cổng chào Tân Mai', 1], ['Ngã 4 Vincom', 1],
      ['Ngã 3 Hãng dầu', 4], ['Chung cư Thanh Bình', 1], ['Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', 6], ['Bưu điện Tỉnh', 2],
    ];
    const { trips, unknown } = planWeekendDay(counts.flatMap(([station, count]) => crowd(station, count)));
    expect(unknown).toEqual([]);
    expect(trips.length).toBe(7);
    expect(trips.reduce((n, t) => n + t.riders.length, 0)).toBe(112);
    expect(trips.filter(t => t.riders.length > 15).length).toBe(2);
    expect(Math.max(...trips.map(t => t.riders.length))).toBeLessThanOrEqual(28);
  });

  it('đón từ trạm xa về công ty', () => {
    const riders = [person('A', 'Ngã 4 Thủ Đức'), person('B', 'Chợ Gò Vấp'), person('C', 'Hóc Môn (Chùa Hoằng Pháp)')];
    expect(sortTrip('HCM03', riders).map(p => p.hoTen)).toEqual(['C', 'B', 'A']);
  });

  it('gán xe vừa chỗ, không trùng xe, không lấy taxi; hết xe thì để trống', () => {
    const xe = (BienSoXe: string, LoaiXe: string) => ({ MaXe: BienSoXe, BienSoXe, LoaiXe, TenTaiXe: '', SoDienThoaiTaiXe: '' });
    const vehicles = weekendVehicles([xe('60A-1', '45 chỗ'), xe('60A-2', '16 chỗ'), xe('60A-3', '29 chỗ'), xe('T-1', 'Taxi 7 chỗ')]);
    const trip = (route: string, count: number) => ({ route, riders: crowd('BV 7B', count), vehicle: null });
    const trips = [trip('BH01', 10), trip('BH02', 20), trip('BH03', 12)];
    assignWeekendVehicles(trips, vehicles);
    expect(trips.map(t => (t.vehicle as { plate: string } | null)?.plate ?? null)).toEqual([null, '60A-3', '60A-2']);
  });
});
