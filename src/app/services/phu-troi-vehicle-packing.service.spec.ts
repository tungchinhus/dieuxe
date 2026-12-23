import { PackingFleetVehicle, PhuTroiVehiclePackingService, VehicleLoad } from './phu-troi-vehicle-packing.service';
import { PhuTroiVehicleRouteSortService, SortableRegistration } from './phu-troi-vehicle-route-sort.service';

const PHUOC_TAN = 'Phước Tân (Cây xăng Toàn Dung)';
const BEN_GO = 'Ngã 3 Bến Gỗ';
const LONG_BINH_TAN = 'Ngã 3 Long Bình Tân';
const VUNG_TAU = 'Ngã 4 Vũng Tàu (Ajinomoto)';

describe('Xếp xe phụ trội (phu-troi-vehicle-packing)', () => {
  const sort = new PhuTroiVehicleRouteSortService();
  const packing = new PhuTroiVehiclePackingService(sort);

  /** Danh sách nhân viên giả: [trạm, số người]. */
  const people = (...stations: [string, number][]): SortableRegistration[] => {
    let id = 0;
    return stations.flatMap(([tramXe, count]) =>
      Array.from({ length: count }, () => ({ hoTen: `NV ${String(++id).padStart(3, '0')}`, tramXe }))
    );
  };
  const fleet = (...routes: string[]): PackingFleetVehicle[] =>
    routes.map(route => ({ plate: route, routes: [route], capacity: 15 }));
  const stationsOf = (load: VehicleLoad<SortableRegistration>) => load.registrations.map(r => r.tramXe!);
  const summary = (load: VehicleLoad<SortableRegistration>) =>
    stationsOf(load).reduce<Record<string, number>>((acc, s) => ({ ...acc, [s]: (acc[s] || 0) + 1 }), {});
  const vehiclesOf = (loads: VehicleLoad<SortableRegistration>[]) => loads.filter(l => !l.isTaxi);
  const taxisOf = (loads: VehicleLoad<SortableRegistration>[]) => loads.filter(l => l.isTaxi);

  // Số người theo trạm của phiếu xếp tay ngày 30/11/2026.
  const day3011 = () =>
    people(
      [PHUOC_TAN, 4], [LONG_BINH_TAN, 1], [VUNG_TAU, 3], ['Ngã 4 Thủ Đức', 4], ['RMK', 1], ['Chợ Gò Vấp', 1],
      ['BV Đồng Nai', 2], ['Nhà trẻ Hoa Sen', 1], ['BV 7B', 1], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 2],
      ['Trường Tiểu học An Bình', 1], ['Cổng chào Tân Mai', 1], ['Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', 1]
    );

  it('30/11: một xe HCM kèm trạm linh động, một xe Biên Hòa', () => {
    const loads = packing.planForFleet(day3011(), fleet('HCM01', 'BH01'));

    expect(loads.map(l => l.registrations.length)).toEqual([14, 10]);
    expect(stationsOf(loads[0]).filter((s, i, a) => a.indexOf(s) === i)).toEqual([
      PHUOC_TAN, LONG_BINH_TAN, VUNG_TAU, 'Ngã 4 Thủ Đức', 'RMK', 'Chợ Gò Vấp',
    ]);
  });

  it('chỉ dùng số xe cần thiết và chọn đủ hai hướng dù đã gán nhiều xe', () => {
    const loads = packing.planForFleet(day3011(), fleet('HCM01', 'HCM02', 'BH01', 'BH02'));

    expect(loads.map(l => l.routeLabel)).toEqual(['HCM01', 'BH01']);
    expect(loads.map(l => l.registrations.length)).toEqual([14, 10]);
  });

  it('vừa một xe thì gom HCM với hướng An Bình – Huỳnh Văn Lũy', () => {
    const loads = packing.planForFleet(
      people([BEN_GO, 3], ['Bà Chiểu', 6], ['Cổng chào Tân Mai', 6]),
      fleet('HCM01', 'BH01', 'BH02')
    );

    expect(loads.length).toBe(1);
    expect(loads[0].registrations.length).toBe(15);
  });

  it('hướng BV Đồng Nai – Đại Lộ không chung xe với hướng HCM dù vừa 15 người (07/12, dữ liệu web 15 người)', () => {
    const loads = packing.planForFleet(
      people(
        [PHUOC_TAN, 4], [VUNG_TAU, 2], ['BV Đồng Nai', 1], ['Nhà trẻ Hoa Sen', 1], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 1],
        ['Ngã 3 An Bình', 1], ['Trường Tiểu học An Bình', 1], ['Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', 1], ['Ngã 4 Thủ Đức', 1], ['RMK', 1]
      ),
      fleet('HCM01', 'BH01', 'BH02')
    );

    expect(taxisOf(loads).length).toBe(0);
    expect(loads.map(l => l.registrations.length)).toEqual([11, 4]);
    expect(summary(loads[1])).toEqual({ 'BV Đồng Nai': 1, 'Nhà trẻ Hoa Sen': 1, 'BV Tâm Hồng Phước': 1, 'Giáo xứ Đại Lộ': 1 });
  });

  it('dư 1 người mà hết xe: người ở trạm gần công ty nhất đi taxi', () => {
    const loads = packing.planForFleet(people([BEN_GO, 2], ['Bà Chiểu', 14]), fleet('HCM01'));

    expect(vehiclesOf(loads).length).toBe(1);
    expect(summary(vehiclesOf(loads)[0])).toEqual({ [BEN_GO]: 1, 'Bà Chiểu': 14 });
    expect(taxisOf(loads).map(stationsOf)).toEqual([[BEN_GO]]);
  });

  it('còn xe thì dư người lên thêm xe, không gọi taxi (21/12, 23/12); hết xe thì dư tối đa 5 người đi taxi', () => {
    const one = packing.planForFleet(people([BEN_GO, 1], ['Bà Chiểu', 15]), fleet('HCM01', 'HCM02'));
    const five = packing.planForFleet(people([BEN_GO, 5], ['Bà Chiểu', 15]), fleet('HCM01'));

    expect(vehiclesOf(one).length).toBe(2);
    expect(taxisOf(one).length).toBe(0);
    expect(taxisOf(five).map(l => l.registrations.length)).toEqual([5]);
  });

  it('một hướng quá tải: chuyển người sang xe còn chỗ trước khi nghĩ đến taxi', () => {
    const loads = packing.planForFleet(
      people(['Ngã 4 Thủ Đức', 8], ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 3], ['BV 7B', 14]),
      fleet('HCM01', 'BH01')
    );

    expect(taxisOf(loads).length).toBe(0);
    expect(loads.map(l => l.registrations.length)).toEqual([10, 15]);
    // Người chuyển sang xe HCM là người ở trạm gần công ty nhất của xe quá tải.
    expect(summary(loads[0])).toEqual({ 'Cổng 11 (Cây xăng Thành Thái Thịnh)': 2, 'Ngã 4 Thủ Đức': 8 });
  });

  it('trạm linh động được chuyển sang xe còn chỗ trước các trạm khác', () => {
    // 25 người, 2 xe: trạm linh động không vừa nguyên trạm vào xe nào thì tách ra cho đủ chỗ.
    const loads = packing.planForFleet(
      people([PHUOC_TAN, 5], ['Bà Chiểu', 12], ['BV 7B', 12]),
      fleet('HCM01', 'BH01')
    );

    expect(taxisOf(loads).length).toBe(0);
    expect(summary(loads[0])).toEqual({ [PHUOC_TAN]: 3, 'Bà Chiểu': 12 });
    expect(summary(loads[1])).toEqual({ [PHUOC_TAN]: 2, 'BV 7B': 12 });
  });

  it('không mất, không trùng người và không xe nào quá sức chứa', () => {
    const stations = [PHUOC_TAN, BEN_GO, VUNG_TAU, 'RMK', 'Bà Chiểu', 'BV 7B', 'Cổng chào Tân Mai', 'Hà Huy Giáp', 'Trạm lạ'];
    for (let total = 1; total <= 80; total++) {
      const riders = people(...stations.map((s, i): [string, number] => [s, Math.floor((total + i) / stations.length)]));
      const loads = packing.planForFleet(riders, fleet('HCM01', 'HCM02', 'BH01', 'BH02'));
      const names = loads.flatMap(l => l.registrations.map(r => r.hoTen));

      expect(names.length).toBe(riders.length);
      expect(new Set(names).size).toBe(riders.length);
      vehiclesOf(loads).forEach(l => expect(l.registrations.length).toBeLessThanOrEqual(15));
      taxisOf(loads).forEach(l => expect(l.registrations.length).toBeLessThanOrEqual(6));
    }
  });

  // Số người theo trạm của phiếu xếp tay ngày 01/12/2026 (một người ghi "Bệnh viện 7B").
  const day0112 = () =>
    people(
      [BEN_GO, 1], [VUNG_TAU, 3], ['Ngã 4 Thủ Đức', 4], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1],
      ['Đinh Tiên Hoàng-ĐBP', 1], ['Bà Chiểu', 1], ['Chợ Gò Vấp', 2],
      ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 3], ['Nhà trẻ Hoa Sen', 2],
      ['BV 7B', 2], ['Bệnh viện 7B', 1], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 2],
      [PHUOC_TAN, 7], [LONG_BINH_TAN, 2], ['Ngã 3 An Bình', 2], ['Trường Tiểu học An Bình', 5], ['UBND P.Bình Đa', 1],
      ['Đầu đường Trần Quốc Toản', 1], ['Chùa Long Quang Tự', 3], ['Cổng chào Tân Mai', 1], ['Chung cư Thanh Bình', 1],
      ['Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', 5]
    );
  const reserve29: PackingFleetVehicle = { plate: 'XE29', routes: [], capacity: 28, reserve: true };

  it('01/12: chỉ có 3 xe 16 chỗ thì lấy xe 29 chỗ thay cho xe 16 chỗ thứ tư', () => {
    const loads = packing.planForFleet(day0112(), [...fleet('HCM01', 'BH01', 'BH02'), reserve29]);

    expect(loads.map(l => [l.plateDisplay, l.routeLabel, l.registrations.length])).toEqual([
      ['HCM01', 'HCM01', 15], ['BH01', 'BH01', 15], ['XE29', 'BH02', 28],
    ]);
    // Trạm trên từng xe, đúng thứ tự đón của phiếu.
    const stopsOf = (load: VehicleLoad<SortableRegistration>) => [...new Set(stationsOf(load).map(s => sort.stationName(s)))];
    expect(stopsOf(loads[0])).toEqual([
      BEN_GO, VUNG_TAU, 'Ngã 4 Thủ Đức', 'RMK', 'Hàng Xanh (Gần Văn Thánh)', 'Đinh Tiên Hoàng-ĐBP', 'Bà Chiểu', 'Chợ Gò Vấp',
    ]);
    expect(stopsOf(loads[1])).toEqual([
      'Cổng 11 (Cây xăng Thành Thái Thịnh)', 'Công viên Tam Hiệp', 'BV Đồng Nai', 'Nhà trẻ Hoa Sen', 'BV 7B',
      'BV Tâm Hồng Phước', 'Giáo xứ Đại Lộ',
    ]);
    expect(stopsOf(loads[2])).toEqual([
      PHUOC_TAN, LONG_BINH_TAN, 'Ngã 3 An Bình', 'Trường Tiểu học An Bình', 'UBND P.Bình Đa', 'Đầu đường Trần Quốc Toản',
      'Chùa Long Quang Tự', 'Cổng chào Tân Mai', 'Chung cư Thanh Bình', 'Ngã 3 Huỳnh Văn Lũy (đối diện Metro)',
    ]);
  });

  it('đủ xe 16 chỗ thì không thuê xe 29 chỗ: hai xe 16 chỗ rẻ hơn một xe 29 chỗ (người dùng 08/12)', () => {
    const loads = packing.planForFleet(day0112(), [...fleet('HCM01', 'BH01', 'BH02', 'BH03'), reserve29]);

    expect(loads.some(l => l.plateDisplay === 'XE29')).toBeFalse();
    expect(loads.filter(l => !l.isTaxi).length).toBe(4);
    expect(loads.flatMap(l => l.registrations).length).toBe(58);
    loads.forEach(l => expect(l.registrations.length).toBeLessThanOrEqual(15));
  });

  it('26 người một hướng: hai xe 16 chỗ, không dồn lên xe 29 chỗ', () => {
    const riders = people(['Ngã 3 An Bình', 4], ['Trường Tiểu học An Bình', 8], ['Chùa Long Quang Tự', 6], ['Cổng chào Tân Mai', 2],
      ['Chung cư Thanh Bình', 1], ['Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', 5]);
    const loads = packing.planForFleet(riders, [...fleet('BH01', 'BH02'), { plate: 'XE29', routes: ['BH03'], capacity: 28 }]);

    expect(loads.map(l => l.plateDisplay)).toEqual(['BH01', 'BH02']);
    expect(loads.flatMap(l => l.registrations).length).toBe(26);
  });

  // Ngày 4 xe 16 chỗ (02–04/12/2026): HCM | B | C | D + Phước Tân + Vũng Tàu; Long Bình Tân, Bến Gỗ lên xe HCM hoặc C.
  const HVL = 'Ngã 3 Huỳnh Văn Lũy (đối diện Metro)';
  const hcm = (): [string, number][] => [
    ['Ngã 4 Thủ Đức', 4], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1], ['Đinh Tiên Hoàng-ĐBP', 1], ['Bà Chiểu', 1], ['Chợ Gò Vấp', 3],
  ];
  const cumC: [string, number][] = [
    ['Ngã 3 An Bình', 2], ['Trường Tiểu học An Bình', 5], ['UBND P.Bình Đa', 1], ['Đầu đường Trần Quốc Toản', 1],
    ['Chùa Long Quang Tự', 3], ['Cổng chào Tân Mai', 1],
  ];
  const plan = (riders: SortableRegistration[]) => packing.planForFleet(riders, fleet('HCM01', 'BH01', 'BH02', 'BH03')).map(summary);
  const total = (load: Record<string, number>) => Object.values(load).reduce((a, b) => a + b, 0);

  it('02/12: Long Bình Tân lên xe HCM, Bến Gỗ sang xe C, Phước Tân dư 2 người sang xe B', () => {
    const loads = plan(
      people(
        ...hcm(), [LONG_BINH_TAN, 2], [BEN_GO, 1], [PHUOC_TAN, 7], [VUNG_TAU, 4], ['Chung cư Thanh Bình', 1], [HVL, 5],
        ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 2], ['Nhà trẻ Hoa Sen', 2],
        ['BV 7B', 2], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 1], ...cumC
      )
    );

    expect(loads.map(total)).toEqual([14, 14, 14, 15]);
    expect(loads[0][LONG_BINH_TAN]).toBe(2);
    expect(loads[1][PHUOC_TAN]).toBe(2);
    expect(loads[2][BEN_GO]).toBe(1);
    expect(loads[3]).toEqual({ [PHUOC_TAN]: 5, [VUNG_TAU]: 4, 'Chung cư Thanh Bình': 1, [HVL]: 5 });
  });

  it('03/12: xe HCM và xe C còn chỗ bằng nhau thì Bến Gỗ lên xe HCM', () => {
    const loads = plan(
      people(
        ...hcm(), [LONG_BINH_TAN, 1], [BEN_GO, 1], [PHUOC_TAN, 7], [VUNG_TAU, 2], ['Chung cư Thanh Bình', 1], [HVL, 5],
        ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 3], ['Nhà trẻ Hoa Sen', 2],
        ['BV 7B', 3], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 2], ...cumC
      )
    );

    expect(loads.map(total)).toEqual([14, 15, 13, 15]);
    expect(loads[0][BEN_GO]).toBe(1);
    expect(loads[0][LONG_BINH_TAN]).toBe(1);
    expect(loads[2]).toEqual(Object.fromEntries(cumC));
    expect(loads[3]).toEqual({ [PHUOC_TAN]: 7, [VUNG_TAU]: 2, 'Chung cư Thanh Bình': 1, [HVL]: 5 });
  });

  it('04/12: xe HCM chỉ còn 1 chỗ thì Long Bình Tân sang xe C, Bến Gỗ lên xe HCM', () => {
    const loads = plan(
      people(
        ['Ngã 4 Thủ Đức', 5], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1], ['Đinh Tiên Hoàng-ĐBP', 1], ['Bà Chiểu', 2],
        ['Chợ Gò Vấp', 3], [LONG_BINH_TAN, 2], [BEN_GO, 1], [PHUOC_TAN, 7], [VUNG_TAU, 3], ['Chung cư Thanh Bình', 1], [HVL, 4],
        ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 2], ['BV Đồng Nai', 3], ['Nhà trẻ Hoa Sen', 1],
        ['BV 7B', 3], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 1], ...cumC
      )
    );

    expect(loads.map(total)).toEqual([15, 12, 15, 15]);
    expect(loads[0][BEN_GO]).toBe(1);
    expect(loads[2][LONG_BINH_TAN]).toBe(2);
    expect(loads[3]).toEqual({ [PHUOC_TAN]: 7, [VUNG_TAU]: 3, 'Chung cư Thanh Bình': 1, [HVL]: 4 });
  });

  it('08/12: xe HCM lấy Bến Gỗ + Vũng Tàu cho đủ 14, Long Bình Tân sang xe D', () => {
    const loads = plan(
      people(
        ['Ngã 4 Thủ Đức', 2], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1], ['Đinh Tiên Hoàng-ĐBP', 1], ['Bà Chiểu', 1],
        ['Chợ Gò Vấp', 3], [LONG_BINH_TAN, 2], [BEN_GO, 1], [PHUOC_TAN, 6], [VUNG_TAU, 3], ['Chung cư Thanh Bình', 1], [HVL, 4],
        ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 3], ['Nhà trẻ Hoa Sen', 2],
        ['BV 7B', 3], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 1], ...cumC
      )
    );

    expect(loads.map(total)).toEqual([14, 14, 13, 13]);
    expect(loads[0][BEN_GO]).toBe(1);
    expect(loads[0][VUNG_TAU]).toBe(3);
    expect(loads[2]).toEqual(Object.fromEntries(cumC));
    expect(loads[3]).toEqual({ [PHUOC_TAN]: 6, [LONG_BINH_TAN]: 2, 'Chung cư Thanh Bình': 1, [HVL]: 4 });
  });

  const day1012 = () =>
    people(
      ['Ngã 4 Thủ Đức', 2], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1], ['Đinh Tiên Hoàng-ĐBP', 1], ['Chợ Gò Vấp', 3],
      [VUNG_TAU, 3], [LONG_BINH_TAN, 2], [PHUOC_TAN, 7], ['Chung cư Thanh Bình', 1], [HVL, 4],
      ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 3], ['Nhà trẻ Hoa Sen', 2],
      ['BV 7B', 3], ['BV Tâm Hồng Phước', 2], ['Giáo xứ Đại Lộ', 1], ...cumC
    ).map(r => ({ ...r, thoiGianKetThuc: '19h00' }));
  const late = (end: string) =>
    people(['BV 7B', 2], [VUNG_TAU, 1], ['Ngã 3 An Bình', 1], ['Ngã 3 Hãng dầu', 1])
      .map(r => ({ ...r, hoTen: `Muộn ${r.hoTen}`, thoiGianKetThuc: end }));
  const xe7: PackingFleetVehicle = { plate: 'XE7', routes: [], capacity: 6, reserve: true };

  it('10/12: 54 người thì mỗi xe chừa 1 ghế, Cổng 11 sang xe HCM; 5 người về 20:00 đi riêng xe 7 chỗ', () => {
    const loads = packing.planForFleet([...day1012(), ...late('20h00')], [...fleet('HCM01', 'BH01', 'BH02', 'BH03'), xe7]);
    const sums = loads.map(summary);

    expect(loads.map(l => [l.plateDisplay, l.routeLabel, l.registrations.length])).toEqual([
      ['HCM01', 'HCM01', 13], ['BH01', 'BH01', 14], ['BH02', 'BH02', 13], ['BH03', 'BH03', 14], ['XE7', 'BH04', 5],
    ]);
    expect(sums[0][VUNG_TAU]).toBe(3);
    expect(sums[0]['Cổng 11 (Cây xăng Thành Thái Thịnh)']).toBe(1);
    expect(sums[2]).toEqual(Object.fromEntries(cumC));
    expect(sums[3][LONG_BINH_TAN]).toBe(2);
    expect(loads[4].registrations.every(r => r.thoiGianKetThuc === '20h00')).toBeTrue();
  });

  it('về lệch giờ mà hết xe thì chuyến sau đi xe tạm; lệch 15 phút vẫn chung chuyến (10/12)', () => {
    const four = fleet('HCM01', 'BH01', 'BH02', 'BH03');
    expect(packing.planForFleet([...day1012(), ...late('20:00')], four).map(l => l.routeLabel)).toEqual(
      ['HCM01', 'BH01', 'BH02', 'BH03', 'XE TẠM']
    );
    const mixed = people(['BV 7B', 3]).concat(late('19:15'));
    expect(packing.planForFleet(mixed, four).length).toBe(1);
  });

  it('không đổi một xe 16 chỗ thành xe 7 chỗ + taxi', () => {
    const loads = packing.planForFleet(day1012(), [...fleet('HCM01', 'BH01', 'BH02', 'BH03'), xe7]);
    expect(loads.map(l => l.plateDisplay)).toEqual(['HCM01', 'BH01', 'BH02', 'BH03']);
  });

  it('15/12: Vũng Tàu lấp đầy xe HCM, Phước Tân đi nguyên trạm với xe B đầu, Bến Gỗ + Long Bình Tân lên xe 29 chỗ', () => {
    const c11 = 'Cổng 11 (Cây xăng Thành Thái Thịnh)';
    const riders = people(
      ['Ngã 4 Thủ Đức', 3], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 2], ['Đinh Tiên Hoàng-ĐBP', 1], ['Bà Chiểu', 1],
      ['Chợ Gò Vấp', 2], [VUNG_TAU, 4], [BEN_GO, 1], [LONG_BINH_TAN, 2], [PHUOC_TAN, 7],
      [c11, 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 4], ['Nhà trẻ Hoa Sen', 2], ['BV 7B', 5],
      ['BV Tâm Hồng Phước', 5], ['Giáo xứ Đại Lộ', 1],
      ['Cầu Hiệp Hòa', 1], ['Ngã 3 An Bình', 2], ['Trường Tiểu học An Bình', 5], ['UBND P.Bình Đa', 2],
      ['Đầu đường Trần Quốc Toản', 1], ['Chùa Long Quang Tự', 3], ['Cổng chào Tân Mai', 1], ['Chung cư Thanh Bình', 1], [HVL, 7]
    );
    const loads = packing.planForFleet(riders, [...fleet('HCM01', 'BH01', 'BH02'), reserve29]).map(summary);
    // Danh mục còn dư xe 16 chỗ (như trên web) vẫn ra đúng 3 xe 16 + 1 xe 29, không phải 5 xe 16 chỗ.
    const xe7: PackingFleetVehicle = { plate: 'XE7', routes: [], capacity: 6, reserve: true };
    for (const extra of [[], [xe7]]) {
      const full = packing.planForFleet(riders, [...fleet('HCM01', 'BH01', 'BH02', 'BH03', 'Chưa phân tuyến'), reserve29, ...extra]);
      expect(full.map(summary)).toEqual(loads);
    }
    // Một người ghi tên trạm kiểu khác vẫn đi cùng trạm.
    let renamed = false;
    const mixed = riders.map(r => (r.tramXe === VUNG_TAU && !renamed ? ((renamed = true), { ...r, tramXe: 'Ngã 4 Vũng tàu' }) : r));
    expect(packing.planForFleet(mixed, [...fleet('HCM01', 'BH01', 'BH02'), reserve29]).map(l => l.registrations.length)).toEqual([15, 15, 13, 26]);
    // Người làm qua đêm không chiếm ghế.
    const night = people(['BV 7B', 1], ['Ngã 4 Vincom', 1]).map(r => ({ ...r, hoTen: `Đêm ${r.hoTen}`, thoiGianKetThuc: 'Qua đêm' }));
    expect(packing.planForFleet([...riders, ...night], [...fleet('HCM01', 'BH01', 'BH02'), reserve29]).map(summary)).toEqual(loads);

    expect(loads.map(total)).toEqual([15, 15, 13, 26]);
    expect(loads[0][VUNG_TAU]).toBe(4);
    expect(loads[1]).toEqual({ [PHUOC_TAN]: 7, [c11]: 1, 'Công viên Tam Hiệp': 3, 'BV Đồng Nai': 4 });
    expect(loads[2]).toEqual({ 'Nhà trẻ Hoa Sen': 2, 'BV 7B': 5, 'BV Tâm Hồng Phước': 5, 'Giáo xứ Đại Lộ': 1 });
    expect(loads[3][BEN_GO]).toBe(1);
    expect(loads[3][LONG_BINH_TAN]).toBe(2);
  });

  it('17/12: về 18:00 đi chung chuyến 19:00; cụm B > C+D nên xe 29 chỗ chở cụm B + Phước Tân, C và D mỗi cụm một xe 16 chỗ', () => {
    const c11 = 'Cổng 11 (Cây xăng Thành Thái Thịnh)';
    const riders = people(
      ['Ngã 4 Thủ Đức', 2], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1], ['Bà Chiểu', 1], ['Chợ Gò Vấp', 4],
      [PHUOC_TAN, 6], [c11, 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 5], ['Nhà trẻ Hoa Sen', 2],
      ['BV 7B', 5], ['BV Tâm Hồng Phước', 4], ['Giáo xứ Đại Lộ', 1],
      [BEN_GO, 1], [VUNG_TAU, 6], ['Chung cư Thanh Bình', 1], [HVL, 5], ['Ngã 3 Hãng dầu', 1],
      [LONG_BINH_TAN, 3], ['Ngã 3 An Bình', 3], ['Trường Tiểu học An Bình', 4], ['Đầu đường Trần Quốc Toản', 1],
      ['Chùa Long Quang Tự', 3], ['Cổng chào Tân Mai', 1]
    ).concat([{ hoTen: 'Sớm 1', tramXe: 'Hai Bà Trưng', thoiGianKetThuc: '18:00' }]);

    const loads = packing.planForFleet(
      riders,
      [...fleet('HCM01', 'BH01', 'BH02', 'BH03', 'Chưa phân tuyến'), reserve29]
    );
    const sums = loads.map(summary);

    expect(loads.map(l => l.registrations.length)).toEqual([11, 27, 15, 14]);
    expect(loads.map(l => l.routeLabel)).toEqual(['HCM01', 'BH01', 'BH02', 'BH03']);
    expect(sums[0]['Hai Bà Trưng']).toBe(1);
    expect(sums[1][PHUOC_TAN]).toBe(6);
    expect(sums[2][LONG_BINH_TAN]).toBe(3);
    expect(sums[3][BEN_GO]).toBe(1);
    expect(sums[3][VUNG_TAU]).toBe(6);

    // 65 người (> 60, tức vượt 4 xe 16 chỗ): dùng 3 xe 16 + 1 xe 29 thay vì 4 xe 16 + taxi (Excel 17/12).
    const sixtyFive = riders.slice(0, riders.length - 2);
    const loads65 = packing.planForFleet(
      sixtyFive,
      [...fleet('HCM01', 'BH01', 'BH02', 'BH03', 'Chưa phân tuyến'), reserve29]
    );
    expect(taxisOf(loads65).length).toBe(0);
    expect(loads65.length).toBe(4);
    expect(loads65[1].plateDisplay).toBe('XE29');

    // 74 người: 3 xe 16 + 1 xe 29 đầy, dư 1 người đi taxi; không lấy xe 16 chỗ thứ năm.
    const loads74 = packing.planForFleet(
      riders.concat(people(['Trường Tiểu học An Bình', 7]).map(r => ({ ...r, hoTen: `Thêm ${r.hoTen}` }))),
      [...fleet('HCM01', 'BH01', 'BH02', 'BH03', 'Chưa phân tuyến'), reserve29]
    );
    expect(vehiclesOf(loads74).length).toBe(4);
    expect(taxisOf(loads74).map(l => l.registrations.length)).toEqual([1]);
  });

  it('18/12: đội 2 xe 16 + 1 xe 29 chở C+D, Phước Tân vừa xe HCM nên lên HCM, còn Bến Gỗ + Long Bình Tân + Vũng Tàu lên hết xe 29 chỗ', () => {
    const c11 = 'Cổng 11 (Cây xăng Thành Thái Thịnh)';
    const riders = people(
      [PHUOC_TAN, 3], ['Ngã 4 Thủ Đức', 2], ['RMK', 2], ['Hàng Xanh (Gần Văn Thánh)', 1],
      ['Đinh Tiên Hoàng-ĐBP', 1], ['Bà Chiểu', 1], ['Chợ Gò Vấp', 3],
      [c11, 1], ['Công viên Tam Hiệp', 3], ['BV Đồng Nai', 3], ['Nhà trẻ Hoa Sen', 1], ['BV 7B', 5], ['BV Tâm Hồng Phước', 2],
      [BEN_GO, 1], [LONG_BINH_TAN, 3], [VUNG_TAU, 2], ['Ngã 3 An Bình', 1], ['Trường Tiểu học An Bình', 4],
      ['UBND P.Bình Đa', 1], ['Đầu đường Trần Quốc Toản', 1], ['Chùa Long Quang Tự', 3], ['Cổng chào Tân Mai', 1],
      ['Ngã 4 Vincom', 1], ['Chung cư Thanh Bình', 1], [HVL, 4]
    );
    const loads = packing.planForFleet(riders, [...fleet('HCM01', 'BH01'), reserve29]);
    const sums = loads.map(summary);

    expect(loads.map(l => [l.routeLabel, l.registrations.length])).toEqual([['HCM01', 13], ['BH01', 15], ['BH02', 23]]);
    expect(sums[0][PHUOC_TAN]).toBe(3);
    expect(sums[2][BEN_GO]).toBe(1);
    expect(sums[2][LONG_BINH_TAN]).toBe(3);
    expect(sums[2][VUNG_TAU]).toBe(2);
  });

  it('21/12: 36 người đi 3 xe 16 chỗ, không taxi; mỗi trạm linh động lên xe đúng tuyến lịch trình', () => {
    const riders = people(
      ['Ngã 4 Thủ Đức', 4], ['Hai Bà Trưng', 1], ['Bà Chiểu', 1], ['Chợ Gò Vấp', 3], [BEN_GO, 1], [LONG_BINH_TAN, 1],
      ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 1], ['BV Đồng Nai', 4], ['Nhà trẻ Hoa Sen', 1],
      ['BV 7B', 3], ['BV Tâm Hồng Phước', 2], [PHUOC_TAN, 2],
      ['Ngã 3 An Bình', 2], ['Trường Tiểu học An Bình', 3], ['Chùa Long Quang Tự', 2], ['Ngã 3 Hãng dầu', 1], [VUNG_TAU, 3]
    );
    const loads = packing.planForFleet(riders, [...fleet('HCM01', 'BH01', 'BH02', 'BH03'), reserve29]);
    const sums = loads.map(summary);

    expect(loads.map(l => [l.routeLabel, l.registrations.length])).toEqual([['HCM01', 11], ['BH01', 14], ['BH02', 11]]);
    expect(sums[0][BEN_GO]).toBe(1);
    expect(sums[0][LONG_BINH_TAN]).toBe(1);
    expect(sums[1][PHUOC_TAN]).toBe(2);
    expect(sums[2][VUNG_TAU]).toBe(3);
  });

  it('23/12: 48 người đi 4 xe 16 chỗ; C + D chung một xe, cụm B hai xe, xe B thứ hai chở trạm linh động', () => {
    const riders = people(
      ['Ngã 4 Thủ Đức', 4], ['RMK', 2], ['Hàng Xanh', 1], ['Trường Lý Tự Trọng', 2], ['Bà Chiểu', 1], ['Chợ Gò Vấp', 3],
      ['Cổng 11 (Cây xăng Thành Thái Thịnh)', 1], ['Công viên Tam Hiệp', 1], ['BV Đồng Nai', 2], ['Nhà trẻ Hoa Sen', 1],
      ['BV 7B', 4], ['BV Tâm Hồng Phước', 4], ['Giáo xứ Đại Lộ', 1],
      ['Ngã 3 An Bình', 3], ['Trường Tiểu học An Bình', 3], ['UBND P.Bình Đa', 1], ['Đầu đường Trần Quốc Toản', 1],
      ['Chùa Long Quang Tự', 2], ['Cổng chào Tân Mai', 1], ['Cầu Hiệp Hòa', 1], ['Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', 2],
      [PHUOC_TAN, 2], [BEN_GO, 1], [LONG_BINH_TAN, 1], [VUNG_TAU, 3]
    );
    const loads = packing.planForFleet(riders, [...fleet('HCM01', 'BH01', 'BH02', 'BH03'), reserve29]);
    const sums = loads.map(summary);

    expect(taxisOf(loads).length).toBe(0);
    expect(loads.map(l => l.registrations.length)).toEqual([14, 9, 11, 14]);
    expect(sums[0][LONG_BINH_TAN]).toBe(1);
    expect(sums[1]['BV 7B']).toBe(4);
    expect(sums[2]).toEqual(jasmine.objectContaining({ [PHUOC_TAN]: 2, [BEN_GO]: 1, [VUNG_TAU]: 3, 'BV Tâm Hồng Phước': 4 }));
    expect(sums[3]['Cầu Hiệp Hòa']).toBe(1);
  });

  it('xe lớn gán tuyến đứng đâu trong đội xe thì vẫn về cụm C + D (01/12)', () => {
    const xe29: PackingFleetVehicle = { plate: 'XE29', routes: ['BH01'], capacity: 28 };
    const loads = packing.planForFleet(day0112(), [fleet('HCM01')[0], xe29, fleet('BH02')[0]]);

    expect(loads.map(l => [l.plateDisplay, l.registrations.length])).toEqual([['HCM01', 15], ['BH02', 15], ['XE29', 28]]);
  });

  it('07/12: 18 người 3 hướng đi 2 xe, hướng An Bình – Huỳnh Văn Lũy đi chung xe HCM, xe Biên Hòa riêng', () => {
    const loads = packing.planForFleet(
      people(
        [PHUOC_TAN, 4], [LONG_BINH_TAN, 1], [VUNG_TAU, 2], ['Ngã 3 An Bình', 1], ['Trường Tiểu học An Bình', 1], [HVL, 1],
        ['Ngã 4 Thủ Đức', 1], ['RMK', 1], ['Chợ Gò Vấp', 2],
        ['BV Đồng Nai', 1], ['Nhà trẻ Hoa Sen', 1], ['BV Tâm Hồng Phước', 1], ['Giáo xứ Đại Lộ', 1]
      ),
      fleet('HCM01', 'BH01', 'BH02')
    );

    expect(taxisOf(loads).length).toBe(0);
    expect(loads.map(l => l.registrations.length)).toEqual([14, 4]);
    expect(summary(loads[1])).toEqual({ 'BV Đồng Nai': 1, 'Nhà trẻ Hoa Sen': 1, 'BV Tâm Hồng Phước': 1, 'Giáo xứ Đại Lộ': 1 });

    // Có xe 7 chỗ dự bị thì 4 người Biên Hòa đi xe 7 chỗ thay vì xe 16 chỗ thứ hai (phiếu 07/12).
    const xe7: PackingFleetVehicle = { plate: 'XE7', routes: [], capacity: 6, reserve: true };
    const withSmall = packing.planForFleet(loads.flatMap(l => l.registrations), [...fleet('HCM01', 'BH01'), xe7]);
    expect(withSmall.map(l => [l.plateDisplay, l.registrations.length])).toEqual([['HCM01', 14], ['XE7', 4]]);
  });

  it('một xe 29 chỗ đã gán tuyến cũng không thay cho hai xe của hai hướng (30/11)', () => {
    const xe29: PackingFleetVehicle = { plate: 'XE29', routes: ['BH03'], capacity: 28 };
    const loads = packing.planForFleet(day3011(), [...fleet('HCM01', 'BH01'), xe29]);

    expect(loads.map(l => l.routeLabel)).toEqual(['HCM01', 'BH01']);
  });

  it('một xe 29 chỗ dự bị không thay cho hai xe của hai hướng', () => {
    const loads = packing.planForFleet(day3011(), [...fleet('HCM01', 'BH01'), reserve29]);

    expect(loads.map(l => l.routeLabel)).toEqual(['HCM01', 'BH01']);
  });

  it('viết đầy đủ hay viết tắt và các cặp tên đồng nghĩa vẫn là cùng một trạm', () => {
    expect(sort.stationName('Bệnh viện 7B')).toBe('BV 7B');
    expect(sort.stationName('Đinh Tiên Hoàng-ĐBP')).toBe('Đinh Tiên Hoàng-ĐBP');

    expect(sort.stationName('Ngã Tư Vũng Tàu')).toBe('Ngã 4 Vũng Tàu (Ajinomoto)');
    expect(sort.stationName('Ngã 4 Vũng Tàu')).toBe('Ngã 4 Vũng Tàu (Ajinomoto)');
    expect(sort.stationName('Hai Bà Trưng')).toBe('Hai Bà Trưng-ĐBP');
    expect(sort.stationName('Hai Bà Trưng - ĐBP')).toBe('Hai Bà Trưng-ĐBP');
    expect(sort.stationName('Gò Vấp')).toBe('Chợ Gò Vấp');

    // Khi sắp xếp, hai cách ghi cùng trạm được gom chung và sắp theo họ tên.
    const mixed = sort.sortRegistrations([
      { hoTen: 'Trần B', tramXe: 'Gò Vấp' },
      { hoTen: 'An A', tramXe: 'Chợ Gò Vấp' },
      { hoTen: 'Vũ D', tramXe: 'Hai Bà Trưng-ĐBP' },
      { hoTen: 'Bùi C', tramXe: 'Hai Bà Trưng' },
      { hoTen: 'Phạm F', tramXe: 'Ngã Tư Vũng Tàu' },
      { hoTen: 'Đỗ E', tramXe: 'Ngã 4 Vũng Tàu (Ajinomoto)' },
    ]);
    expect(mixed.map(r => r.hoTen)).toEqual(['Đỗ E', 'Phạm F', 'Bùi C', 'Vũ D', 'An A', 'Trần B']);
    expect(sort.uniqueStationsInOrder(mixed)).toEqual(['Ngã 4 Vũng Tàu (Ajinomoto)', 'Hai Bà Trưng-ĐBP', 'Chợ Gò Vấp']);
  });

  it('thứ tự đón theo lịch trình: RMK, Cát Lái, Hàng Xanh, Hai Bà Trưng', () => {
    const order = ['RMK', 'Ngã 3 Cát Lái', 'Hàng Xanh', 'Hai Bà Trưng'];
    const sorted = sort.sortRegistrations(people(...[...order].reverse().map((s): [string, number] => [s, 1])));

    expect(sorted.map(r => r.tramXe)).toEqual(order);
  });
});
