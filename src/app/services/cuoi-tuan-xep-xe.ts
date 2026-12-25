import { XeDuaDon } from '../models/vehicle.model';
import { isDayShift, WeekendPerson } from './cuoi-tuan-import';
import type { OvertimeSheetBlock } from './phu-troi-excel-layout';
import { PHU_TROI_NON_SHUTTLE_STATIONS, PHU_TROI_STATIONS, foldPhuTroiText } from './phu-troi-station-zones';
import { passengerCapacityOf, rentalCostOf } from './phu-troi-vehicle-packing.service';
import { PhuTroiVehicleRouteSortService } from './phu-troi-vehicle-route-sort.service';

/**
 * Bảy tuyến "HÀNH CHÁNH THỨ 7, CHỦ NHẬT" trong "Lịch trình xe đưa rước", trạm theo thứ tự đón buổi sáng (xa → công ty).
 * Khác tuyến phụ trội: Phước Tân chỉ có ở BH01, BH02; Cát Lái chỉ ở HCM03; Hàng Xanh không có ở HCM03.
 */
export const WEEKEND_ROUTES: Readonly<Record<string, readonly string[]>> = {
  HCM01: [
    'BV Hòa Hảo', 'Hai Bà Trưng-ĐBP', 'Đinh Tiên Hoàng', 'Hàng Xanh (Gần Văn Thánh)', 'RMK', 'Ngã 4 Thủ Đức',
    'Ngã 3 Long Bình Tân', 'Ngã 3 Bến Gỗ',
  ],
  HCM02: [
    'Trường Lý Tự Trọng', 'Hàng Xanh (Gần Văn Thánh)', 'RMK', 'Ngã 4 Thủ Đức', 'Ngã 3 Long Bình Tân', 'Ngã 3 Bến Gỗ',
  ],
  HCM03: [
    'Hóc Môn', 'Chợ Gò Vấp', 'Bà Chiểu', 'Ngã 3 Cát Lái', 'RMK', 'Ngã 4 Thủ Đức', 'Ngã 3 Long Bình Tân', 'Ngã 3 Bến Gỗ',
  ],
  BH01: [
    'Giáo xứ Đại Lộ', 'Giáo xứ Lộc Lâm', 'BV Tâm Hồng Phước', 'Nhà trẻ Hoa Sen', 'BV Đồng Nai', 'Công viên Tam Hiệp',
    'Cổng 11 (Cây xăng Thành Thái Thịnh)', 'Phước Tân (Cây xăng Toàn Dung)',
  ],
  BH02: [
    'BV 7B', 'Nhà trẻ Hoa Sen', 'BV Đồng Nai', 'Công viên Tam Hiệp', 'Cổng 11 (Cây xăng Thành Thái Thịnh)',
    'Phước Tân (Cây xăng Toàn Dung)',
  ],
  BH03: [
    'Bưu điện Tỉnh', 'Ngã 4 Vincom', 'Chùa Long Quang Tự', 'Cổng chào Tân Mai', 'Đầu đường Trần Quốc Toản',
    'UBND P.Bình Đa', 'Ngã 3 An Bình', 'Trường Tiểu học An Bình', 'Ngã 4 Vũng Tàu (Ajinomoto)', 'Ngã 3 Long Bình Tân',
    'Ngã 3 Bến Gỗ',
  ],
  BH04: [
    'Ngã 3 Huỳnh Văn Lũy (đối diện Metro)', 'Chung cư Thanh Bình', 'Hà Huy Giáp', 'Ngã 3 Hãng dầu', 'Cầu Hiệp Hòa',
    'Ngã 4 Vũng Tàu (Ajinomoto)', 'Ngã 3 Long Bình Tân', 'Ngã 3 Bến Gỗ',
  ],
};

const CODES = Object.keys(WEEKEND_ROUTES);
/** Khách tối đa của xe 16 / 29 / 45 chỗ. */
const CAPACITIES = [15, 28, 44];
const UNASSIGNED_PLATE = '(chưa gán xe)';
const sort = new PhuTroiVehicleRouteSortService();

export interface WeekendVehicle {
  id: string;
  plate: string;
  capacity: number;
  driverName: string;
  driverPhone: string;
}

export interface WeekendTrip {
  route: string;
  riders: WeekendPerson[];
  vehicle: WeekendVehicle | null;
}

export interface WeekendPlan {
  trips: WeekendTrip[];
  /** Trạm không có trên tuyến thứ 7, chủ nhật nào: người điều xe tự chuyển vào chuyến. */
  unknown: WeekendPerson[];
  /** Đi ca (14h–22h, 22h–6h...) có đăng ký trạm xe: chưa có quy định xe nên chỉ liệt kê. */
  shift: WeekendPerson[];
  selfCommute: WeekendPerson[];
}

function stationOf(tramXe: string): string {
  const name = PHU_TROI_STATIONS[sort.stationRank(tramXe)]?.name || '';
  return name === 'Hàng Xanh' ? 'Hàng Xanh (Gần Văn Thánh)' : name;
}

/** Xe nhỏ nhất chở vừa; quá 44 người thì vẫn trả xe 45 chỗ (màn hình báo quá tải). */
export function capacityFor(count: number): number {
  return CAPACITIES.find(c => c >= count) ?? CAPACITIES[CAPACITIES.length - 1];
}

/** Xếp theo thứ tự đón buổi sáng của tuyến; trạm không thuộc tuyến (chuyển tay) đứng cuối; cùng trạm theo họ tên. */
export function sortTrip(route: string, riders: WeekendPerson[]): WeekendPerson[] {
  const stops = WEEKEND_ROUTES[route] || [];
  const order = (p: WeekendPerson) => {
    const index = stops.indexOf(stationOf(p.tramXe));
    return index < 0 ? stops.length + sort.stationRank(p.tramXe) : index;
  };
  return [...riders].sort((a, b) => order(a) - order(b) || a.hoTen.localeCompare(b.hoTen, 'vi'));
}

/**
 * Mỗi tuyến một xe. Trạm chỉ có ở một tuyến thì đi tuyến đó; trạm nằm trên nhiều tuyến (Thủ Đức, Phước Tân...) đi nguyên
 * trạm trên tuyến nào làm tổng chi phí thuê xe thấp nhất, ngang nhau thì chọn cách các xe đều người nhất.
 */
export function planWeekendDay(people: WeekendPerson[]): WeekendPlan {
  const plan: WeekendPlan = { trips: [], unknown: [], shift: [], selfCommute: [] };
  const groups = new Map<string, WeekendPerson[]>();
  for (const person of people) {
    const folded = foldPhuTroiText(person.tramXe);
    const station = stationOf(person.tramXe);
    if (PHU_TROI_NON_SHUTTLE_STATIONS.some(name => folded.startsWith(foldPhuTroiText(name)))) plan.selfCommute.push(person);
    else if (!isDayShift(person)) plan.shift.push(person);
    else if (!station) plan.unknown.push(person);
    else groups.set(station, [...(groups.get(station) || []), person]);
  }

  const loads = CODES.map(() => 0);
  const byRoute: WeekendPerson[][] = CODES.map(() => []);
  const shared: { riders: WeekendPerson[]; routes: number[] }[] = [];
  for (const [station, riders] of groups) {
    const routes = CODES.map((_, i) => i).filter(i => WEEKEND_ROUTES[CODES[i]].includes(station));
    if (routes.length > 1) {
      shared.push({ riders, routes });
    } else {
      loads[routes[0]] += riders.length;
      byRoute[routes[0]].push(...riders);
    }
  }

  // Thử hết các cách đặt trạm chung (tối đa 28.800 cách với bảy tuyến này).
  const choice: number[] = [];
  let best = { cost: Infinity, spread: Infinity, choice: [] as number[] };
  const visit = (index: number) => {
    if (index === shared.length) {
      const used = loads.filter(Boolean);
      const cost = used.reduce((n, load) => n + rentalCostOf(capacityFor(load)) + Math.max(0, load - 44) * 10, 0);
      const spread = used.reduce((n, load) => n + load * load, 0);
      if (cost < best.cost - 1e-9 || (cost < best.cost + 1e-9 && spread < best.spread)) {
        best = { cost, spread, choice: [...choice] };
      }
      return;
    }
    for (const route of shared[index].routes) {
      choice[index] = route;
      loads[route] += shared[index].riders.length;
      visit(index + 1);
      loads[route] -= shared[index].riders.length;
    }
  };
  visit(0);
  shared.forEach((group, i) => byRoute[best.choice[i]].push(...group.riders));

  plan.trips = CODES.map((route, i) => ({ route, riders: sortTrip(route, byRoute[i]), vehicle: null })).filter(
    trip => trip.riders.length
  );
  return plan;
}

/** Xe đưa đón trong danh mục (từ 16 chỗ, không tính taxi), mỗi biển số một xe. */
export function weekendVehicles(catalog: XeDuaDon[]): WeekendVehicle[] {
  const seen = new Set<string>();
  return catalog.flatMap(xe => {
    const key = (xe.BienSoXe || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    const capacity = passengerCapacityOf(xe.LoaiXe, xe.BienSoXe);
    if (!key || !xe.LoaiXe || capacity < CAPACITIES[0] || seen.has(key)) return [];
    seen.add(key);
    return [{ id: key, plate: xe.BienSoXe, capacity, driverName: xe.TenTaiXe || '', driverPhone: xe.SoDienThoaiTaiXe || '' }];
  });
}

/** Gán xe tạm: chuyến đông chọn trước, xe nhỏ nhất vừa chỗ, theo thứ tự danh mục. Xe 45 chỗ chỉ cho chuyến trên 28 người. */
export function assignWeekendVehicles(trips: WeekendTrip[], vehicles: WeekendVehicle[]): void {
  const free = [...vehicles].sort((a, b) => a.capacity - b.capacity);
  for (const trip of [...trips].sort((a, b) => b.riders.length - a.riders.length)) {
    const index = free.findIndex(v => v.capacity >= trip.riders.length && (v.capacity <= 28 || trip.riders.length > 28));
    trip.vehicle = index < 0 ? null : free.splice(index, 1)[0];
  }
}

/** Nội dung phiếu, dùng chung cho Excel và PDF (cùng bố cục phiếu phụ trội). */
export function buildWeekendBlocks(plan: WeekendPlan): OvertimeSheetBlock[] {
  const block = (header: string, people: WeekendPerson[]): OvertimeSheetBlock => ({
    header,
    rows: people.map(p => ({ hoTen: p.hoTen, tramXe: sort.stationName(p.tramXe), dienThoai: p.dienThoai, tu: p.tu, den: p.den })),
  });
  const blocks = plan.trips
    .filter(trip => trip.riders.length)
    .map(({ route, riders, vehicle }) => {
      const seats = (vehicle?.capacity ?? capacityFor(riders.length)) + 1;
      return block(
        `TUYẾN: ${route} | Tài xế: ${vehicle?.driverName || 'Chưa phân công'} | SĐT: ${vehicle?.driverPhone || 'Chưa cập nhật'}` +
          ` | Xe: ${seats} chỗ - ${vehicle?.plate || UNASSIGNED_PLATE}`,
        riders
      );
    });
  if (plan.unknown.length) blocks.push(block('CHƯA RÕ TUYẾN', sort.sortRegistrations(plan.unknown)));
  if (plan.shift.length) blocks.push(block('ĐI CA (chưa xếp xe)', sort.sortRegistrations(plan.shift)));
  if (plan.selfCommute.length) blocks.push(block('TUYẾN: TỰ TÚC', sort.sortRegistrations(plan.selfCommute)));
  return blocks;
}
