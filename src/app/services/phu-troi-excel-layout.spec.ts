import * as XLSX from 'xlsx';
import { buildOvertimeXlsx, OvertimeSheetRow } from './phu-troi-excel-layout';

describe('Trình bày Excel phiếu phụ trội', () => {
  const row = (hoTen: string, tramXe: string): OvertimeSheetRow => ({
    hoTen, tramXe, dienThoai: '0900000000', tu: '15:45', den: '19:00',
  });

  it('dòng tuyến nằm trên danh sách, ô trạm gộp theo nhóm, mỗi xe một khối, tiêu đề chỉ ở đầu', () => {
    const bytes = buildOvertimeXlsx('Phieu', 'Ngày 30/11/2026', [
      { header: 'TUYẾN: HCM01', rows: [row('A & <B>', 'RMK'), row('B', 'RMK'), row('C', 'Chợ Gò Vấp')] },
      { header: 'TUYẾN: BH01', rows: [row('D', 'BV 7B')] },
    ]);
    const sheet = XLSX.read(bytes, { type: 'array' }).Sheets['Phieu'];
    const merges = (sheet['!merges'] || []).map(range => XLSX.utils.encode_range(range));

    expect(sheet['A1'].v).toBe('PHIẾU BÁO LÀM THÊM GIỜ');
    expect(sheet['A4'].v).toBe('TUYẾN: HCM01');
    expect(sheet['A5'].v).toBe(1);
    expect(sheet['B5'].v).toBe('A & <B>');
    expect(sheet['D5'].v).toBe('0900000000');
    expect(merges).toContain('A4:F4');
    expect(merges).toContain('C5:C6');
    expect(merges.some(ref => ref.startsWith('C7'))).toBeFalse();
    // Khối thứ hai không lặp tiêu đề và ngày, chỉ lặp hàng tên cột.
    expect(sheet['A9'].v).toBe('STT');
    expect(sheet['A10'].v).toBe('TUYẾN: BH01');
    expect(sheet['B11'].v).toBe('D');
  });
});
