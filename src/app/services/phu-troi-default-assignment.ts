import type { RouteVehicleAssignment } from './excel-export.service';
import { XeDuaDon } from '../models/vehicle.model';
import { passengerCapacityOf } from './phu-troi-vehicle-packing.service';

const ROUTE_ORDER = ['HCM01', 'HCM02', 'HCM03', 'BH01', 'BH02', 'BH03', 'BH04'];
const SELF_COMMUTE_ROUTE = 'TỰ TÚC';
/** Xe đưa đón nhỏ nhất là 16 chỗ (15 khách); xe 4/7 chỗ và taxi do logic xếp xe tự thêm khi dư người. */
const MIN_SHUTTLE_CAPACITY = 15;
/** Xe người điều xe thường dùng cho từng tuyến (phiếu xếp tay 30/11 và 01/12). Không có trong danh mục thì bỏ qua. */
const PREFERRED_PLATES: Readonly<Record<string, string>> = {
  HCM01: '60F01800',
  BH01: '60B06121',
};
/** Chỉ xe 29 chỗ (28 khách) được tự lấy làm xe dự bị; 45 chỗ không (01/12: 3 xe có 29 chỗ, không gộp lên xe 45). */
const MAX_RESERVE_CAPACITY = 28;
/** Xe 7 chỗ chở 6 khách. */
const SMALL_CAPACITY = 6;
/** Xe lớn dự bị được chọn trước khi có nhiều xe cùng cỡ (12/11, 01/12). */
const PREFERRED_LARGE_PLATE = '51B32914';

const normalizePlate = (plate: string) => (plate || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();

/**
 * Gán xe tự động cho các tuyến khi xuất phiếu phụ trội (không qua popup): mỗi tuyến một xe khác nhau, tuyến có xe
 * quen thì lấy xe đó, còn lại ưu tiên xe 16 chỗ rồi mới tới xe lớn hơn, theo thứ tự trong danh mục xe. Hết xe thì
 * tuyến đó để trống. Xe 29 chỗ chưa gán tuyến nào được kèm theo (routeCode rỗng) làm xe dự bị cho logic xếp xe.
 */
export function buildDefaultVehicleAssignments(
  routes: { routeName: string; registrations?: unknown[] }[],
  vehicles: XeDuaDon[]
): RouteVehicleAssignment[] {
  const orderOf = (code: string) => {
    const index = ROUTE_ORDER.indexOf(code);
    return index < 0 ? ROUTE_ORDER.length : index;
  };
  const seenPlates = new Set<string>();
  const available = vehicles
    .map(vehicle => ({ vehicle, plate: normalizePlate(vehicle.BienSoXe), capacity: passengerCapacityOf(vehicle.LoaiXe, vehicle.BienSoXe) }))
    .filter(({ vehicle, plate, capacity }) => {
      // Xe 45 chỗ không tự gán cho tuyến nào: hết xe 16/29 chỗ thì tuyến dùng xe tạm "chưa gán xe" để người điều xe chọn
      // (đối chiếu 01–04/12: có xe 45 chỗ trong danh mục thì code gộp cả Biên Hòa lên đó thay vì 2–3 xe 16 chỗ).
      if (!plate || !vehicle.LoaiXe || capacity < MIN_SHUTTLE_CAPACITY || capacity > MAX_RESERVE_CAPACITY || seenPlates.has(plate)) {
        return false;
      }
      seenPlates.add(plate);
      return true;
    })
    .sort((a, b) => a.capacity - b.capacity);

  const active = routes
    .filter(route => route.routeName !== SELF_COMMUTE_ROUTE && route.registrations?.length)
    .sort((a, b) => orderOf(a.routeName) - orderOf(b.routeName) || a.routeName.localeCompare(b.routeName, 'vi'));

  // Giữ xe quen cho đúng tuyến trước, các tuyến còn lại mới lấy lần lượt.
  const taken = new Set<string>();
  const chosen = active.map(route => {
    const preferred = available.find(v => v.plate === PREFERRED_PLATES[route.routeName]);
    if (preferred) taken.add(preferred.plate);
    return preferred;
  });
  chosen.forEach((vehicle, index) => {
    if (vehicle) return;
    const next = available.find(v => !taken.has(v.plate));
    if (next) taken.add(next.plate);
    chosen[index] = next;
  });

  const toAssignment = ({ vehicle, capacity }: (typeof available)[number], routeCode: string, employeeCount: number) => {
    const seats = capacity + 1;
    return {
      routeId: routeCode,
      routeName: routeCode,
      routeCode,
      employeeCount,
      assignedVehicle: {
        vehicleId: vehicle.MaXe,
        licensePlate: `${seats}C - ${vehicle.BienSoXe}`,
        vehicleType: vehicle.LoaiXe,
        capacity: seats,
        garageId: vehicle.MaNhaXe || '',
        garageName: '',
      },
      assignedDriver: {
        driverName: vehicle.TenTaiXe || '',
        phoneNumber: vehicle.SoDienThoaiTaiXe || '',
      },
      assignedAt: new Date(),
      thuTu: 0,
    };
  };

  const assigned = active.flatMap((route, index) => {
    const vehicle = chosen[index];
    return vehicle ? [toAssignment(vehicle, route.routeName, route.registrations!.length)] : [];
  });
  // Xe 7 chỗ của công ty (không phải taxi) làm xe dự bị nhỏ: hướng ít người (≤ 6) đi xe này thay vì thêm một xe 16 chỗ
  // (07/12: 4 người hướng BV Đồng Nai – Đại Lộ đi xe 7 chỗ). Không gán cho tuyến nào.
  const seenSmall = new Set<string>();
  const smallReserve = vehicles
    .map(vehicle => ({ vehicle, plate: normalizePlate(vehicle.BienSoXe), capacity: passengerCapacityOf(vehicle.LoaiXe, vehicle.BienSoXe) }))
    .filter(({ vehicle, plate, capacity }) => {
      if (!plate || !vehicle.LoaiXe || /taxi/i.test(vehicle.LoaiXe) || capacity !== SMALL_CAPACITY || seenSmall.has(plate)) return false;
      seenSmall.add(plate);
      return true;
    })
    .map(v => toAssignment(v, '', 0));
  const reserve = available
    .filter(v => v.capacity > MIN_SHUTTLE_CAPACITY && v.capacity <= MAX_RESERVE_CAPACITY && !taken.has(v.plate))
    .sort((a, b) => Number(b.plate === PREFERRED_LARGE_PLATE) - Number(a.plate === PREFERRED_LARGE_PLATE))
    .map(v => toAssignment(v, '', 0));
  return [...assigned, ...reserve, ...smallReserve];
}
