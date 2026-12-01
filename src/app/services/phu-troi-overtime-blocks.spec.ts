import { buildOvertimeBlocks, formatOvertimeDate } from './phu-troi-overtime-blocks';
import { buildOvertimePageHtml } from './phu-troi-pdf-layout';
import { PhuTroiVehiclePackingService } from './phu-troi-vehicle-packing.service';
import { PhuTroiVehicleRouteSortService } from './phu-troi-vehicle-route-sort.service';

describe('Nội dung phiếu phụ trội dùng chung cho Excel và PDF', () => {
  const sort = new PhuTroiVehicleRouteSortService();
  const packing = new PhuTroiVehiclePackingService(sort);
  const groups = [
    { routeName: 'HCM01', registrations: [{ hoTen: 'Nguyễn A', tramXe: 'RMK' }, { hoTen: 'Trần B', tramXe: 'RMK' }, { hoTen: '(2)', tramXe: 'RMK' }] },
    { routeName: 'TỰ TÚC', registrations: [{ hoTen: 'Lê C', tramXe: 'Tự túc' }] },
  ];

  it('mỗi xe một khối, tự túc ở cuối, thiếu tài xế thì ghi giá trị tạm', () => {
    const blocks = buildOvertimeBlocks(groups, [], packing, sort);

    expect(blocks.map(b => b.header)).toEqual([
      'TUYẾN: XE TẠM | Tài xế: Chưa phân công | SĐT: Chưa cập nhật | Xe: 16 chỗ - (chưa gán xe)',
      'TUYẾN: TỰ TÚC',
    ]);
    expect(blocks[0].rows.map(r => [r.hoTen, r.tu, r.den])).toEqual([
      ['Nguyễn A', '15:45', '19:00'],
      ['Trần B', '15:45', '19:00'],
    ]);
  });

  it('trang PDF: dòng tuyến nằm trên danh sách và ô trạm gộp', () => {
    const [block] = buildOvertimeBlocks(groups, [], packing, sort);
    const page = document.createElement('div');
    page.innerHTML = buildOvertimePageHtml(formatOvertimeDate(new Date(2026, 10, 30)), block);
    const rows = page.querySelectorAll('tbody tr');

    expect(page.textContent).toContain('Ngày 30/11/2026');
    expect(rows[0].textContent).toContain('TUYẾN: XE TẠM');
    expect(rows[1].querySelectorAll('td')[2].getAttribute('rowspan')).toBe('2');
    expect(rows[2].querySelectorAll('td').length).toBe(5);
  });

  it('trang PDF sau không lặp tiêu đề và ngày, vẫn có hàng tên cột và dòng tuyến', () => {
    const [block] = buildOvertimeBlocks(groups, [], packing, sort);
    const page = document.createElement('div');
    page.innerHTML = buildOvertimePageHtml(null, block);

    expect(page.textContent).not.toContain('PHIẾU BÁO LÀM THÊM GIỜ');
    expect(page.textContent).not.toContain('Ngày');
    expect(page.querySelectorAll('thead th').length).toBe(6);
    expect(page.querySelector('tbody tr')!.textContent).toContain('TUYẾN: XE TẠM');
  });
});
