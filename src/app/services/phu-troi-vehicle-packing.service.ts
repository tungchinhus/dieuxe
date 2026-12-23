import { Injectable } from '@angular/core';
import { isOvernight, parseTime } from './excel-import-sanitize';
import { PhuTroiVehicleRouteSortService, SortableRegistration } from './phu-troi-vehicle-route-sort.service';
import {
  PHU_TROI_FLOATING_ORDER,
  PHU_TROI_FLOATING_RULES,
  PHU_TROI_MAX_TAXI_OVERFLOW,
  PHU_TROI_NON_SHUTTLE_STATIONS,
  PHU_TROI_ROUTES,
  PHU_TROI_STATIONS,
  PhuTroiFloatingTarget,
} from './phu-troi-station-zones';

export interface PackedVehicle<T> {
  /** Sức chứa hành khách của xe (không tính ghế tài xế). */
  capacity: number;
  registrations: T[];
}

/** Phân công xe cho tuyến lấy từ dialog (chỉ các trường cần dùng). */
export interface PackingAssignment {
  routeCode: string;
  assignedVehicle: { licensePlate: string; vehicleType?: string };
  assignedDriver: { driverName: string; phoneNumber: string };
}

export interface PackingRouteGroup<T> {
  routeName: string;
  registrations: T[];
}

/** Một phiếu xe sau khi xếp: biển số, tài xế và danh sách nhân viên đã sắp theo trạm. */
export interface VehicleLoad<T> {
  plateDisplay: string;
  routeLabel: string;
  driverName: string;
  driverPhone: string;
  isTaxi: boolean;
  registrations: T[];
}

/** Xe trong đội xe để xếp; xe tạm (optional) chỉ dùng khi cần, xe thật luôn được dùng. */
export interface PackingFleetVehicle {
  plate: string;
  routes?: string[];
  driverName?: string;
  driverPhone?: string;
  capacity: number;
  optional?: boolean;
  /** Xe lớn dự bị: chỉ lấy khi nhờ nó bớt được xe, hoặc không đủ xe 16 chỗ. */
  reserve?: boolean;
}

const SELF_COMMUTE_ROUTE = 'TỰ TÚC';
const ROUTE_ORDER = ['HCM01', 'HCM02', 'BH01', 'BH02', 'BH03'];
const DEFAULT_CAPACITY = 15;
const MIN_VEHICLES = 4;
/** Giờ về lệch từ chừng này phút trở lên là chuyến khác (phiếu 10/12: 19:00 và 20:00); lệch ít hơn vẫn chung chuyến. */
const TRIP_GAP_MINUTES = 45;
const DEFAULT_END_TIME = '19:00';
/**
 * Chi phí tương đối của taxi: đắt hơn thêm một xe 16 chỗ (30/11 đến 23/12 chưa phiếu nào có taxi; 21/12, 23/12 dư
 * 6 và 3 người đều thêm xe 16 chỗ). Taxi chỉ khi thêm xe còn đắt hơn (xe 16 chỗ thứ năm, xem MAX_SHUTTLES) hoặc hết xe.
 */
const TAXI_COST = 1.2;
/** Mỗi chuyến tối đa 4 xe từ 16 chỗ (HCM, B, C, D); cần hơn thì đổi hai xe 16 chỗ lấy xe 29 chỗ (15/12: 69 người đi 3 xe 16 + 1 xe 29, không phải 5 xe 16). */
const MAX_SHUTTLES = 4;
const EXTRA_SHUTTLE_COST = 1.5;
const TEMP_PLATE = '16C - (chưa gán xe)';
/** Giá trị tạm khi xe chưa có tài xế (xe tạm, hoặc danh mục xe thiếu thông tin). */
const DEFAULT_DRIVER_NAME = 'Chưa phân công';
const DEFAULT_DRIVER_PHONE = 'Chưa cập nhật';
/** Taxi 4 chỗ chở tối đa 3 người, taxi 7 chỗ chở tối đa 6 người (trừ ghế tài xế). */
const TAXI_4_CAPACITY = 3;
const TAXI_7_CAPACITY = 6;

/** Dưới 4 người đi taxi 4 chỗ; từ 4 người (đến dưới 7) đi taxi 7 chỗ. */
export function taxiCapacityForCount(count: number): number {
  return count < 4 ? TAXI_4_CAPACITY : TAXI_7_CAPACITY;
}

/** Loại taxi ghi trên phiếu theo số người thực tế trên xe. */
export function taxiSeatsOf(passengerCount: number): 4 | 7 {
  return passengerCount < 4 ? 4 : 7;
}

/**
 * Chi phí tương đối một chuyến theo sức chứa khách (xe 16 chỗ = 1). Xe 29 chỗ đắt hơn hai xe 16 chỗ (người dùng 08/12),
 * xe 7 chỗ của công ty rẻ hơn xe 16 chỗ. Chỉ dùng để so sánh các cách chọn xe, không phải giá thật.
 */
export function rentalCostOf(capacity: number): number {
  return capacity <= 6 ? 0.5 : capacity <= 15 ? 1 : capacity <= 28 ? 2.2 : 3.5;
}

/** Sức chứa hành khách theo loại xe (trừ ghế tài xế): 16 chỗ → 15, 29 chỗ → 28, 45 chỗ → 44. */
export function passengerCapacityOf(vehicleType: string | undefined, plate: string): number {
  const type = (vehicleType || '').toLowerCase();
  if (/(^|\D)4\s*ch/.test(type)) return TAXI_4_CAPACITY;
  if (/taxi/.test(type)) return TAXI_7_CAPACITY;
  if (/(^|\D)7\s*ch/.test(type)) return TAXI_7_CAPACITY;
  // Loại xe quyết định; chỉ khi không ghi loại mới đọc tiền tố trong biển số (số trong biển số dễ gây nhầm).
  for (const text of [type, (plate || '').toLowerCase().match(/^\s*\d{2}c(?=\s*-)/)?.[0] || '']) {
    if (/45/.test(text)) return 44;
    if (/29/.test(text)) return 28;
    if (/16/.test(text)) return 15;
  }
  return DEFAULT_CAPACITY;
}

function plateKey(plate: string): string {
  // Dialog ghi tiền tố loại xe vào biển số ("16C - ", "TAXI - "); cùng biển số là cùng một xe.
  return (plate || '').replace(/^(\d{2}[A-Za-z]|TAXI)\s*-\s*/i, '').replace(/\s+/g, '').toUpperCase();
}

/**
 * Xếp nhân viên phụ trội lên xe theo cách người điều xe làm trong các PDF "DS PHỤ TRỘI" (xem phu-troi-station-zones.ts):
 * 1) bỏ người đi tự túc / ca qua đêm;
 * 2) dùng ít xe nhất (dư tối đa PHU_TROI_MAX_TAXI_OVERFLOW người thì đi taxi, không thuê thêm xe);
 *    thiếu ghế thì người ở trạm gần công ty nhất đi taxi;
 *    chỉ cần 1 xe thì gom tất cả; 2 xe thì một xe đi HCM (kèm trạm linh động), một xe đi Biên Hòa;
 * 3) từ 3 xe: chia trạm thành 4 cụm theo lộ trình (HCM | B | C | D) và phân đội xe cho từng cụm theo số người và sức chứa
 *    (cụm đông dùng nhiều xe, cụm ít người dùng chung một xe với cụm kề);
 * 4) cụm HCM có hai xe thì xe "phía bắc" nhận Bà Chiểu/Gò Vấp/Hóc Môn, xe "phía nam" nhận RMK/Hàng Xanh/Hòa Hảo,
 *    còn Thủ Đức chia theo chữ cái tên cho cân tải;
 * 5) trạm linh động (Phước Tân, Bến Gỗ, Long Bình Tân, Vũng Tàu) lên xe còn chỗ theo thứ tự ưu tiên;
 * 6) xe nào quá sức chứa thì chuyển người sang xe còn chỗ: trạm linh động trước, rồi xe cùng hướng, cuối cùng xe bất kỳ.
 */
@Injectable({ providedIn: 'root' })
export class PhuTroiVehiclePackingService {
  constructor(private sortService: PhuTroiVehicleRouteSortService) {}

  isSelfCommute(registration: SortableRegistration): boolean {
    // Giờ về ghi "qua đêm": sáng hôm sau mới về, không có trên phiếu xe (15/12).
    if (isOvernight(registration.thoiGianKetThuc)) return true;
    const station = this.sortService.fold(registration.tramXe || '');
    // Tự túc, "Ca qua đêm 7h00 sáng hôm sau về": không đi xe đưa đón (PDF xếp chung nhóm tự túc).
    return PHU_TROI_NON_SHUTTLE_STATIONS.some(name => station.startsWith(this.sortService.fold(name)));
  }

  /**
   * Đội xe lấy theo thứ tự tuyến (HCM01, HCM02, BH01, ...), mỗi biển số chỉ tính một xe dù được gán cho nhiều tuyến.
   * Người đi tự túc bị loại. Thiếu xe thì thêm xe 16 chỗ tạm cho đủ 4 xe (xe tạm không dùng đến thì không in).
   */
  planFromAssignments<T extends SortableRegistration>(
    routeGroups: PackingRouteGroup<T>[],
    assignments: PackingAssignment[]
  ): VehicleLoad<T>[] {
    const routes = routeGroups
      .filter(g => g.routeName !== SELF_COMMUTE_ROUTE && g.registrations?.length)
      .sort((a, b) => {
        const ai = ROUTE_ORDER.indexOf(a.routeName);
        const bi = ROUTE_ORDER.indexOf(b.routeName);
        if (ai !== -1 && bi !== -1) return ai - bi;
        if (ai !== -1) return -1;
        if (bi !== -1) return 1;
        return a.routeName.localeCompare(b.routeName, 'vi');
      });

    const fleet = new Map<string, PackingFleetVehicle>();
    for (const route of routes) {
      const assignment = assignments.find(a => a.routeCode === route.routeName);
      const plate = assignment?.assignedVehicle?.licensePlate?.trim() || '';
      const key = plateKey(plate);
      if (!assignment || !key) continue;
      const vehicle = fleet.get(key);
      if (vehicle) {
        vehicle.routes!.push(route.routeName);
        vehicle.driverName ||= (assignment.assignedDriver?.driverName || '').trim();
        vehicle.driverPhone ||= (assignment.assignedDriver?.phoneNumber || '').trim();
      } else {
        fleet.set(key, {
          plate,
          routes: [route.routeName],
          driverName: (assignment.assignedDriver?.driverName || '').trim(),
          driverPhone: (assignment.assignedDriver?.phoneNumber || '').trim(),
          capacity: passengerCapacityOf(assignment.assignedVehicle.vehicleType, plate),
        });
      }
    }
    // Phân công không ghi tuyến (routeCode rỗng) là xe lớn dự bị.
    for (const assignment of assignments.filter(a => !a.routeCode)) {
      const plate = assignment.assignedVehicle.licensePlate.trim();
      const key = plateKey(plate);
      if (!key || fleet.has(key)) continue;
      fleet.set(key, {
        plate,
        routes: [],
        driverName: (assignment.assignedDriver?.driverName || '').trim(),
        driverPhone: (assignment.assignedDriver?.phoneNumber || '').trim(),
        capacity: passengerCapacityOf(assignment.assignedVehicle.vehicleType, plate),
        reserve: true,
      });
    }
    const vehicles = [...fleet.values()];
    for (let i = vehicles.length; i < MIN_VEHICLES; i++) {
      vehicles.push({ plate: TEMP_PLATE, routes: [], capacity: DEFAULT_CAPACITY, optional: true });
    }
    return this.planForFleet(routes.flatMap(r => r.registrations), vehicles);
  }

  /** Xếp người lên đội xe cho trước (xe thật trước, xe tạm optional ở cuối), chỉ dùng số xe cần thiết. Thiếu ghế thì đi taxi. */
  planForFleet<T extends SortableRegistration>(registrations: T[], vehicles: PackingFleetVehicle[]): VehicleLoad<T>[] {
    const trips = this.tripsByEndTime(registrations.filter(r => !this.isSelfCommute(r)));
    const usedCodes = new Set<string>();
    const result: VehicleLoad<T>[] = [];
    let free = vehicles;
    trips.forEach((riders, index) => {
      // Chuyến sau không được gộp vào xe của chuyến trước; hết xe thì dùng xe tạm "chưa gán xe".
      const fleet =
        index > 0 && !free.length ? [{ plate: TEMP_PLATE, routes: [], capacity: DEFAULT_CAPACITY, optional: true }] : free;
      const trip = this.planTrip(riders, fleet, usedCodes);
      result.push(...trip.loads);
      free = free.filter(v => !trip.used.includes(v));
    });
    return result;
  }

  /** Chia người theo giờ về: chỉ tách chuyến riêng cho người về trễ hơn 19:00 từ 45 phút (10/12: 20:00); về sớm hơn (vd. 18:00 ngày 17/12) đi chung chuyến 19:00. */
  private tripsByEndTime<T extends SortableRegistration>(riders: T[]): T[][] {
    // Giờ trống, không đọc được, "qua đêm" hoặc không trễ hơn giờ mặc định (≤ 19:00, vd. 18:00 ngày 17/12): đi chung chuyến 19:00.
    const minutesOfDefault = Number(DEFAULT_END_TIME.slice(0, 2)) * 60;
    const minutesOf = (r: T) => {
      const [h, m] = (parseTime(r.thoiGianKetThuc) || DEFAULT_END_TIME).split(':').map(Number);
      const mins = h * 60 + m;
      return mins <= minutesOfDefault ? minutesOfDefault : mins;
    };
    const trips: { start: number; riders: T[] }[] = [];
    for (const time of [...new Set(riders.map(minutesOf))].sort((a, b) => a - b)) {
      const same = riders.filter(r => minutesOf(r) === time);
      const last = trips[trips.length - 1];
      if (last && time - last.start < TRIP_GAP_MINUTES) last.riders.push(...same);
      else trips.push({ start: time, riders: same });
    }
    return trips.sort((a, b) => b.riders.length - a.riders.length || a.start - b.start).map(t => t.riders);
  }

  private planTrip<T extends SortableRegistration>(
    riders: T[],
    vehicles: PackingFleetVehicle[],
    usedCodes: Set<string>
  ): { loads: VehicleLoad<T>[]; used: PackingFleetVehicle[] } {
    // Xe nhỏ trước, xe lớn sau (giữ thứ tự tuyến giữa các xe cùng cỡ): các cụm được chia cho các xe liền nhau theo thứ tự
    // HCM → B → C → D, nên xe lớn về cụm C/D như phiếu 01/12 (B đi xe 16 chỗ, C + D đi xe 29 chỗ), bất kể tuyến nào được gán xe lớn.
    // Xe nhỏ dưới 16 chỗ (xe 7 chỗ) xếp cuối, để nhận cụm cuối (ít người) chứ không nhận cụm HCM.
    const order = (v: PackingFleetVehicle) => (v.capacity < DEFAULT_CAPACITY ? 1000 + v.capacity : v.capacity);
    const used = this.chooseVehicles(riders, vehicles).slice().sort((a, b) => order(a) - order(b));
    const { boarding, taxiRiders } = this.splitForTaxi(riders, used.reduce((n, v) => n + v.capacity, 0));
    // Đội 4 xe có đúng 1 xe lớn (3 xe 16 + 1 xe 29): nếu cụm B vượt 1 xe 16 chỗ và đông hơn C + D (17/12: B 21 > C+D 19)
    // thì xe 29 chỗ về cụm B (vị trí 1), còn C và D mỗi cụm 1 xe 16 chỗ; ngược lại (15/12: C+D 23 > B 21) xe 29 chỗ về C + D.
    if (
      used.length === 4 &&
      used[0].capacity <= DEFAULT_CAPACITY &&
      used[1].capacity <= DEFAULT_CAPACITY &&
      used[2].capacity <= DEFAULT_CAPACITY &&
      used[3].capacity > DEFAULT_CAPACITY
    ) {
      const countClass = (...cls: string[]) =>
        boarding.filter(r => cls.includes(PHU_TROI_STATIONS[this.sortService.stationRank(r.tramXe || '')]?.cls || '')).length;
      const bCount = countClass('B');
      const cdCount = countClass('C', 'D');
      if (bCount > DEFAULT_CAPACITY && bCount > cdCount) {
        const big = used.pop()!;
        used.splice(1, 0, big);
      }
    }
    const loads = this.assignByFleet(boarding, used);
    const result: VehicleLoad<T>[] = used.map((vehicle, index) => {
      const regs = loads.perVehicle[index];
      const customRoutes = (vehicle.routes || []).filter(code => !/^(HCM|BH)\d+$/i.test(code) && code !== 'Chưa phân tuyến');
      // Đặt mã tuyến theo hướng thực tế của khách trên từng xe (tránh xe 29 chỗ đổi lên cụm B mà vẫn in BH03 còn cụm C in BH01).
      const routeLabel = !regs.length
        ? ''
        : vehicle.optional
          ? customRoutes.join(', ') || 'XE TẠM'
          : customRoutes.join(', ') || this.freeRouteCode(regs, usedCodes);
      return {
        plateDisplay: vehicle.plate,
        routeLabel,
        driverName: vehicle.driverName || DEFAULT_DRIVER_NAME,
        driverPhone: vehicle.driverPhone || DEFAULT_DRIVER_PHONE,
        isTaxi: false,
        registrations: regs,
      };
    });
    // Thiếu ghế: phần còn lại đi taxi (dưới 4 người taxi 4 chỗ, từ 4 người taxi 7 chỗ).
    for (const taxi of this.pack([...taxiRiders, ...loads.leftover], [])) {
      result.push({
        plateDisplay: `TAXI ${taxiSeatsOf(taxi.registrations.length)} chỗ`,
        routeLabel: 'TAXI',
        driverName: '',
        driverPhone: '',
        isTaxi: true,
        registrations: taxi.registrations,
      });
    }
    return { loads: result.filter(load => load.registrations.length > 0), used };
  }

  /** Mã tuyến cho xe dự bị: mã đầu tiên còn trống của hướng đông người nhất trên xe. */
  private freeRouteCode<T extends SortableRegistration>(riders: T[], usedCodes: Set<string>): string {
    const count = (direction: string) => riders.filter(r => this.directionOfStation(r.tramXe || '') === direction).length;
    const direction = count('HCM') > count('BH') ? 'HCM' : 'BH';
    let index = 1;
    while (usedCodes.has(`${direction}0${index}`)) index++;
    const code = `${direction}0${index}`;
    usedCodes.add(code);
    return code;
  }

  /**
   * Chọn ít xe nhất chở được mọi người, cho phép dư tối đa PHU_TROI_MAX_TAXI_OVERFLOW người đi taxi.
   * Xe lớn dự bị (reserve) không được một mình thay hai xe của hai hướng (30/11: 24 người đi 2 xe 16 chỗ);
   * nhờ nó bớt được xe thì lấy (01/12: 58 người đi 16 + 16 + 29 chỗ thay vì 4 xe 16 chỗ).
   * Cùng số xe thì ưu tiên: xe thật trước xe tạm, xe của tuyến trước xe dự bị, đủ hướng (HCM/BH) theo mã tuyến, chở hết không cần taxi,
   * sức chứa vừa đủ, rồi theo thứ tự trong đội xe. Không đủ xe thì dùng tất cả.
   */
  private chooseVehicles<T extends SortableRegistration>(
    riders: T[],
    vehicles: PackingFleetVehicle[]
  ): PackingFleetVehicle[] {
    if (!riders.length) return [];
    const directions = new Set(riders.map(r => this.directionOfStation(r.tramXe || '')).filter(Boolean));
    const classes = new Set(riders.map(r => PHU_TROI_STATIONS[this.sortService.stationRank(r.tramXe || '')]?.cls));
    const hasZoneB = classes.has('B');
    const hasHcm = classes.has('THU_DUC') || classes.has('BAC') || classes.has('NAM');
    let best: { score: number[]; subset: PackingFleetVehicle[] } | null = null;
    const visit = (start: number, subset: PackingFleetVehicle[], size: number) => {
      if (subset.length === size) {
        const capacity = subset.reduce((n, v) => n + v.capacity, 0);
        if (capacity < riders.length - PHU_TROI_MAX_TAXI_OVERFLOW) return;
        // Một xe lớn (dự bị hay đã gán tuyến) không thay hai xe của hai hướng (30/11: 24 người đi 2 xe 16 chỗ).
        if (size === 1 && (subset[0].reserve || subset[0].capacity > DEFAULT_CAPACITY) && directions.size > 1) return;
        // Một xe chở nhiều hướng chỉ khi chở hết mọi người; không gom nhiều hướng rồi cho người dư đi taxi
        // (07/12: 18 người, 3 hướng → 2 xe 16 chỗ, không phải 1 xe + taxi 3 người).
        if (size === 1 && directions.size > 1 && capacity < riders.length) return;
        // Hướng BV Đồng Nai – Đại Lộ (cụm B) và hướng HCM không bao giờ chung một xe, dù vừa 15 người; hướng An Bình –
        // Huỳnh Văn Lũy (C, D) thì gom được với một trong hai (người xếp xe 07/12: "cùng hướng mới gom 1 xe").
        if (size === 1 && hasZoneB && hasHcm) return;
        const covered = [...directions].filter(d => subset.some(v => v.routes?.some(code => code.startsWith(d!)))).length;
        const fits = capacity >= riders.length;
        // Cùng số xe: xe thật trước xe tạm, chở hết trước, tổng sức chứa vừa nhất (07/12: 4 người Biên Hòa đi xe 7 chỗ
        // thay vì xe 16 chỗ thứ hai), rồi đủ hướng theo mã tuyến, rồi ít xe dự bị.
        const shuttles = subset.filter(v => v.capacity >= DEFAULT_CAPACITY).length;
        // Bốn xe 16 chỗ + taxi đắt hơn 3 xe 16 + 1 xe 29 (17/12: 65 người); đã có xe 29 chỗ mà vẫn thiếu vài chỗ thì đi taxi.
        const smallFleetWithTaxi = !fits && shuttles >= MAX_SHUTTLES && subset.every(v => v.capacity <= DEFAULT_CAPACITY);
        const score = [
          subset.filter(v => v.optional).length,
          // Chi phí thuê: xe 29 chỗ đắt hơn hai xe 16 chỗ (người dùng 08/12: 26 người tách 2 xe 16 chỗ thay vì 1 xe 29
          // chỗ), nên chỉ lấy xe lớn khi không đủ xe 16 chỗ (01/12). Xe 7 chỗ của công ty rẻ hơn xe 16 chỗ.
          subset.reduce((n, v) => n + rentalCostOf(v.capacity), 0) +
            (fits ? 0 : TAXI_COST) +
            (smallFleetWithTaxi ? TAXI_COST : 0) +
            EXTRA_SHUTTLE_COST * Math.max(0, shuttles - MAX_SHUTTLES),
          fits ? 0 : 1,
          fits ? capacity : -capacity,
          -covered,
          subset.filter(v => v.reserve).length,
        ];
        const diff = best ? score.map((x, i) => x - best!.score[i]).find(d => d !== 0) ?? 0 : -1;
        if (diff < 0) best = { score, subset: [...subset] };
        return;
      }
      for (let i = start; i < vehicles.length; i++) visit(i + 1, [...subset, vehicles[i]], size);
    };
    // Xét mọi số xe (không dừng ở số xe ít nhất): ít xe hơn chưa chắc rẻ hơn.
    for (let size = 1; size <= vehicles.length; size++) visit(0, [], size);
    return best ? (best as { subset: PackingFleetVehicle[] }).subset : vehicles;
  }

  /** Thiếu ghế thì những người ở trạm gần công ty nhất đi taxi (cước thấp nhất). */
  private splitForTaxi<T extends SortableRegistration>(riders: T[], capacity: number): { boarding: T[]; taxiRiders: T[] } {
    const excess = Math.max(0, riders.length - capacity);
    const nearestFirst = [...riders].sort(
      (a, b) =>
        this.distanceFromCompany(a.tramXe || '') - this.distanceFromCompany(b.tramXe || '') ||
        (b.hoTen || '').localeCompare(a.hoTen || '', 'vi')
    );
    return { taxiRiders: nearestFirst.slice(0, excess), boarding: nearestFirst.slice(excess) };
  }

  /**
   * Độ xa tương đối so với công ty: trạm linh động gần nhất (theo thứ tự trong bảng trạm), các trạm khác theo số trạm
   * phải đi qua trên tuyến ngắn nhất. Trạm lạ coi là xa nhất.
   */
  private distanceFromCompany(tramXe: string): number {
    const station = PHU_TROI_STATIONS[this.sortService.stationRank(tramXe)];
    if (!station) return Number.MAX_SAFE_INTEGER;
    if (station.cls === 'LINH_DONG') return PHU_TROI_STATIONS.indexOf(station);
    const stops = Object.values(PHU_TROI_ROUTES)
      .map(route => route.findIndex(name => name.startsWith(station.name)))
      .filter(index => index >= 0);
    return stops.length ? 100 + Math.min(...stops) : Number.MAX_SAFE_INTEGER;
  }

  /** Hướng đi của trạm; trạm linh động và trạm lạ không thuộc riêng hướng nào. */
  private directionOfStation(tramXe: string): 'HCM' | 'BH' | null {
    const cls = PHU_TROI_STATIONS[this.sortService.stationRank(tramXe)]?.cls;
    if (!cls || cls === 'LINH_DONG') return null;
    return cls === 'THU_DUC' || cls === 'BAC' || cls === 'NAM' ? 'HCM' : 'BH';
  }

  private assignByFleet<T extends SortableRegistration>(
    riders: T[],
    vehicles: PackingFleetVehicle[]
  ): { perVehicle: T[][]; leftover: T[] } {
    const stations = PHU_TROI_STATIONS;
    const nVeh = vehicles.length;
    const caps = vehicles.map(v => v.capacity);
    const size = (groups: T[][]) => groups.reduce((n, g) => n + g.length, 0);
    const rankOf = (group: T[]) => this.sortService.stationRank(group[0].tramXe || '');
    const classOf = (group: T[]): string | null => {
      const rank = rankOf(group);
      return rank >= 0 && rank < stations.length ? stations[rank].cls : null;
    };
    const perVehicle: T[][][] = vehicles.map(() => []);
    if (nVeh === 0) return { perVehicle: [], leftover: riders };

    const groups = this.groupByStation(this.sortService.sortRegistrations(riders));
    const by = (...classes: string[]) => groups.filter(g => classes.includes(classOf(g) || ''));
    const hcmGroups = by('BAC', 'NAM', 'THU_DUC');
    const demand = [size(hcmGroups), size(by('B')), size(by('C')), size(by('D'))];

    // 1) Phân đội xe cho 4 cụm theo thứ tự: mỗi nhóm xe liền nhau; xe thật phải dùng hết, xe tạm (cuối) có thể bỏ.
    const nReal = vehicles.filter(v => !v.optional).length;
    const INF = 1e18;
    const f = Array.from({ length: 5 }, () => Array<number>(nVeh + 1).fill(INF));
    interface Step {
      i: number;
      v: number;
      kind: 'skip' | 'share' | 'multi';
      to: number;
    }
    const back: (Step | null)[][] = Array.from({ length: 5 }, () => Array<Step | null>(nVeh + 1).fill(null));
    const relax = (i: number, v: number, cost: number, step: Step) => {
      if (cost < f[i][v]) {
        f[i][v] = cost;
        back[i][v] = step;
      }
    };
    f[0][0] = 0;
    for (let i = 0; i < 4; i++) {
      for (let v = 0; v <= nVeh; v++) {
        if (f[i][v] >= INF) continue;
        if (demand[i] === 0) {
          relax(i + 1, v, f[i][v], { i, v, kind: 'skip', to: i + 1 });
          continue;
        }
        if (v >= nVeh) continue;
        let sum = 0;
        for (let j = i + 1; j <= 4; j++) {
          sum += demand[j - 1]; // một xe chở chung các cụm i..j-1
          // C + D vừa một xe thì đi chung, không cho cụm D vài người một xe riêng (23/12: D 3 người đi chung xe C,
          // xe thứ tư chia cho cụm B).
          const splitCd = i === 2 && j === 3 && demand[3] > 0 && demand[2] + demand[3] <= caps[v];
          const cost = f[i][v] + Math.max(0, sum - caps[v]) * 1000 + (caps[v] - Math.min(sum, caps[v])) * 0.01 + (splitCd ? 0.5 : 0);
          relax(j, v + 1, cost, { i, v, kind: 'share', to: j });
        }
        let capSum = caps[v];
        for (let g = 2; g <= 3 && v + g <= nVeh; g++) {
          capSum += caps[v + g - 1]; // cụm i dùng g xe
          // Ngang chi phí thì không chia một cụm ra nhiều xe (16/11: HCM 11 đi một xe, B riêng, C + D chung).
          const cost =
            f[i][v] + Math.max(0, demand[i] - capSum) * 1000 + (capSum - Math.min(demand[i], capSum)) * 0.01 + (g - 1) * 0.001;
          relax(i + 1, v + g, cost, { i, v, kind: 'multi', to: g });
        }
      }
    }
    let endV = -1;
    for (let v = nReal; v <= nVeh; v++) if (f[4][v] < INF && (endV < 0 || f[4][v] < f[4][endV])) endV = v;
    const zoneVehicles: number[][] = [[], [], [], []];
    // Đúng 2 xe và có người cả hai hướng: một xe đi HCM, một xe đi Biên Hòa (xếp tay 30/11).
    const bhDemand = demand[1] + demand[2] + demand[3];
    const twoWay = nVeh === 2 && demand[0] > 0 && bhDemand > 0;
    if (twoWay) {
      const serves = (v: number, direction: string) => !!vehicles[v].routes?.some(code => code.startsWith(direction));
      const byRoute = (serves(1, 'HCM') && !serves(0, 'HCM')) || (serves(0, 'BH') && !serves(1, 'BH')) ? 1 : 0;
      // Hướng An Bình – Huỳnh Văn Lũy (cụm C, D) đi chung xe HCM (cùng trạm linh động) nếu xe HCM chở hết, để xe Biên
      // Hòa chỉ chạy hướng BV Đồng Nai – Đại Lộ (07/12: B 4 người đi xe 7 chỗ, HCM + linh động + C/D 14 đi xe 16 chỗ).
      // Không vừa thì C, D đi xe Biên Hòa (30/11: HCM + linh động 14, thêm C/D 3 sẽ quá 15).
      // Thử cả hai cách chọn xe HCM (xe khác cỡ) và hai chỗ cho C/D: ít người dư nhất, rồi C/D theo xe HCM, rồi theo tuyến.
      const floaters = size(by('LINH_DONG'));
      const cdDemand = demand[2] + demand[3];
      const options: { hcm: number; cdWithHcm: boolean; over: number }[] = [];
      for (const hcm of caps[0] === caps[1] ? [byRoute] : [byRoute, 1 - byRoute]) {
        for (const cdWithHcm of demand[1] > 0 && cdDemand > 0 ? [true, false] : [false]) {
          const hcmLoad = demand[0] + floaters + (cdWithHcm ? cdDemand : 0);
          const bhLoad = demand[1] + (cdWithHcm ? 0 : cdDemand);
          options.push({ hcm, cdWithHcm, over: Math.max(0, hcmLoad - caps[hcm]) + Math.max(0, bhLoad - caps[1 - hcm]) });
        }
      }
      const pick = options.reduce((a, b) => (b.over < a.over ? b : a));
      const hcm = pick.hcm;
      const bh = 1 - hcm;
      const cd = pick.cdWithHcm ? hcm : bh;
      zoneVehicles.splice(0, 4, [hcm], [bh], [cd], [cd]);
    } else if (endV < 0) {
      // Không phân được (vd. nhiều xe thật hơn số cụm có người): dồn vào xe đầu, phần quá tải tự chuyển / đi taxi.
      for (let z = 0; z < 4; z++) zoneVehicles[z] = [0];
    } else {
      let i = 4;
      let v = endV;
      while (i > 0) {
        const step = back[i][v] as Step;
        if (step.kind === 'share') for (let z = step.i; z < step.to; z++) if (demand[z]) zoneVehicles[z].push(step.v);
        if (step.kind === 'multi') for (let g = 0; g < step.to; g++) zoneVehicles[step.i].push(step.v + g);
        i = step.i;
        v = step.v;
      }
    }

    // 2) Đặt người của từng cụm lên xe của cụm đó.
    const add = (vehicle: number, group: T[]) => {
      if (group.length) perVehicle[vehicle].push(group);
    };
    const hcmVehicles = zoneVehicles[0];
    if (hcmVehicles.length === 1) {
      hcmGroups.forEach(g => add(hcmVehicles[0], g));
    } else if (hcmVehicles.length >= 2) {
      const first = hcmVehicles[0];
      const last = hcmVehicles[hcmVehicles.length - 1];
      const thuDuc = (by('THU_DUC')[0] || []).slice().sort((a, b) => (a.hoTen || '').localeCompare(b.hoTen || '', 'vi'));
      if (hcmVehicles.length === 2) {
        by('BAC').forEach(g => add(first, g));
        by('NAM').forEach(g => add(last, g));
        // Thủ Đức: k người đầu (theo chữ cái) lên xe phía nam, còn lại lên xe phía bắc, sao cho hai xe cân tải.
        const la = size(perVehicle[first]);
        const lb = size(perVehicle[last]);
        let k = Math.max(0, Math.min(thuDuc.length, Math.round((la + thuDuc.length - lb) / 2)));
        k = Math.min(k, Math.max(0, caps[last] - lb));
        const overNorth = thuDuc.length - k - Math.max(0, caps[first] - la);
        if (overNorth > 0) k = Math.min(thuDuc.length, k + overNorth);
        add(last, thuDuc.slice(0, k));
        add(first, thuDuc.slice(k));
      } else if (hcmVehicles.length === 3) {
        // Ba xe HCM (05/05, 07/05): xe đầu chỉ chở Thủ Đức, xe hai chở phía nam, xe ba chở phía bắc cùng RMK
        // (RMK nằm chung trên đường của cả hai tuyến nên đi theo xe phía bắc). Phần quá tải do bước 4 chuyển đi.
        const isRmk = (g: T[]) => this.sortService.fold(stations[rankOf(g)]?.name || '').startsWith('rmk');
        const [v0, v1, v2] = hcmVehicles;
        by('THU_DUC').forEach(g => add(v0, g));
        by('NAM').filter(g => !isRmk(g)).forEach(g => add(v1, g));
        by('BAC').forEach(g => add(v2, g));
        by('NAM').filter(isRmk).forEach(g => add(v2, g));
      } else {
        // Từ bốn xe trở lên: dàn đều theo thứ tự bắc → Thủ Đức → nam.
        const ordered = [...by('BAC').flat(), ...thuDuc, ...by('NAM').flat()];
        const target = Math.ceil(ordered.length / hcmVehicles.length);
        hcmVehicles.forEach((vehicle, index) => {
          const take = index === hcmVehicles.length - 1 ? ordered.length : Math.min(target, caps[vehicle]);
          this.groupByStation(ordered.splice(0, take)).forEach(g => add(vehicle, g));
        });
      }
    }
    // Hai xe 16 chỗ cho cụm B, một xe HCM, một xe C + D (23/12): Long Bình Tân lên xe HCM nếu vừa, các trạm linh động
    // khác lên xe B thứ hai; cụm B tách theo thứ tự trạm sao cho hai xe B chở gần bằng nhau (9 và 5 + 6 linh động).
    const isSmall = (v: number) => caps[v] <= DEFAULT_CAPACITY;
    const [b1, b2] = zoneVehicles[1];
    const twoSmallB =
      !twoWay && zoneVehicles[0].length === 1 && zoneVehicles[1].length === 2 && zoneVehicles[2].length === 1 &&
      zoneVehicles[3].length <= 1 && (zoneVehicles[3][0] ?? zoneVehicles[2][0]) === zoneVehicles[2][0] &&
      [zoneVehicles[0][0], b1, b2, zoneVehicles[2][0]].every(isSmall) &&
      new Set([zoneVehicles[0][0], b1, b2, zoneVehicles[2][0]]).size === 4;
    const lbtToHcm = (g: T[]) =>
      stations[rankOf(g)].name === 'Ngã 3 Long Bình Tân' && demand[0] + g.length <= caps[zoneVehicles[0][0]];
    if (twoSmallB) {
      const bGroups = by('B');
      const onB2 = size(by('LINH_DONG').filter(g => !lbtToHcm(g)));
      let cut = 0;
      let best = Infinity;
      for (let k = 0, first = 0; k <= bGroups.length; first += bGroups[k]?.length ?? 0, k++) {
        const second = demand[1] - first + onB2;
        if (first > caps[b1] || second > caps[b2]) continue;
        if (Math.abs(first - second) < best) {
          best = Math.abs(first - second);
          cut = k;
        }
      }
      bGroups.forEach((g, k) => add(k < cut ? b1 : b2, g));
    }
    for (const [zone, cls] of [[1, 'B'], [2, 'C'], [3, 'D']] as const) {
      if (zone === 1 && twoSmallB) continue;
      const vs = zoneVehicles[zone];
      let k = 0;
      for (const group of by(cls)) {
        while (k < vs.length - 1 && size(perVehicle[vs[k]]) + group.length > caps[vs[k]]) k++;
        add(vs[k], group);
      }
    }
    // 3) Trạm linh động theo thứ tự và ưu tiên trong bảng cấu hình.
    const room = (vehicle: number) => caps[vehicle] - size(perVehicle[vehicle]);
    const fit = (group: T[], candidates: number[], spare = 0) =>
      [...new Set(candidates)].filter(v => room(v) >= group.length + spare).sort((a, b) => room(b) - room(a) || a - b)[0];
    const pool = (target: PhuTroiFloatingTarget): number[] =>
      target === 'HCM' ? zoneVehicles[0]
      : target === 'HCM_NAM' || target === 'HCM_NAM_SPARE' ? zoneVehicles[0].slice(-1)
      : target === 'HCM_BAC' ? zoneVehicles[0].slice(0, 1)
      : target === 'B' ? zoneVehicles[1]
      : target === 'B_BIG' ? zoneVehicles[1].filter(v => caps[v] > DEFAULT_CAPACITY)
      : target === 'C' ? zoneVehicles[2]
      : target === 'C_BIG' ? zoneVehicles[2].filter(v => caps[v] > DEFAULT_CAPACITY)
      : target === 'C_SMALL' ? zoneVehicles[2].filter(v => caps[v] <= DEFAULT_CAPACITY)
      : target === 'HCM_OR_C_SMALL'
        ? zoneVehicles[2].some(v => caps[v] <= DEFAULT_CAPACITY)
          ? [...zoneVehicles[0].slice(-1), ...zoneVehicles[2].filter(v => caps[v] <= DEFAULT_CAPACITY)]
          : []
      : target === 'D_SMALL' ? zoneVehicles[3].filter(v => caps[v] <= DEFAULT_CAPACITY)
      : zoneVehicles[3];
    const floaterName = (group: T[]) => stations[rankOf(group)].name;
    const floaterOrder = (group: T[]) => {
      const index = PHU_TROI_FLOATING_ORDER.indexOf(floaterName(group));
      return index < 0 ? PHU_TROI_FLOATING_ORDER.length : index;
    };
    const floaters = by('LINH_DONG').sort((a, b) => floaterOrder(a) - floaterOrder(b));
    const placed = new Set<T[]>();
    // Ngày 4 xe 16 chỗ (HCM, B, C, D mỗi cụm một xe): người xếp xe chọn cả nhóm trạm Long Bình Tân / Bến Gỗ / Vũng Tàu
    // lên xe HCM sao cho xe HCM đầy nhất mà vẫn chừa 1 ghế (14/15), các trạm còn lại sang xe C/D; chỉ lấp đủ 15 khi
    // không thì có người dư (02–04/12, 08/12). Ngang nhau thì ưu tiên trạm xếp trước trong PHU_TROI_FLOATING_ORDER.
    const hcmCar = zoneVehicles[0].length === 1 ? zoneVehicles[0][0] : -1;
    const bCar = zoneVehicles[1].length === 1 ? zoneVehicles[1][0] : -1;
    const [cCar] = zoneVehicles[2];
    const [dCar] = zoneVehicles[3];
    const small = (v: number) => caps[v] <= DEFAULT_CAPACITY;
    const fourSmall =
      !twoWay && hcmCar >= 0 && bCar >= 0 && small(bCar) && zoneVehicles[2].length === 1 && zoneVehicles[3].length === 1 &&
      small(hcmCar) && small(cCar) && small(dCar) &&
      new Set([hcmCar, cCar, dCar]).size === 3 && !zoneVehicles[1].some(v => v === hcmCar || v === cCar || v === dCar);
    if (fourSmall) {
      const sharedNames = ['Ngã 3 Long Bình Tân', 'Ngã 3 Bến Gỗ', 'Ngã 4 Vũng Tàu (Ajinomoto)'];
      const shared = floaters.filter(g => sharedNames.includes(floaterName(g)));
      const phuocTan = floaters.filter(g => floaterName(g) === 'Phước Tân (Cây xăng Toàn Dung)');
      const isVungTau = (g: T[]) => floaterName(g) === 'Ngã 4 Vũng Tàu (Ajinomoto)';
      const realCars = vehicles.map((_, i) => i).filter(i => !vehicles[i].optional);
      // Trạm Cổng 11 (đầu tuyến xe B) chuyển sang xe HCM nếu chỉ có cách đó mới để mọi xe còn dư ít nhất 1 ghế
      // (10/12: 54 người, xe B 15 → 14, xe HCM 13).
      const cong11 = perVehicle[bCar].find(g => floaterName(g).startsWith('Cổng 11'));
      const simulate = (onHcm: T[][], moveCong11: boolean) => {
        const load = vehicles.map((_, v) => size(perVehicle[v]));
        const plan: [number, T[]][] = [];
        const put = (v: number, g: T[]) => {
          load[v] += g.length;
          plan.push([v, g]);
        };
        const left = (v: number) => caps[v] - load[v];
        const best = (g: T[], cands: number[]) => cands.filter(v => left(v) >= g.length).sort((a, b) => left(b) - left(a) || a - b)[0];
        const most = (cands = realCars) => cands.slice().sort((a, b) => left(b) - left(a) || a - b)[0];
        if (moveCong11) load[bCar] -= cong11!.length;
        if (moveCong11) put(hcmCar, cong11!);
        onHcm.forEach(g => put(hcmCar, g));
        const rest = shared.filter(g => !onHcm.includes(g));
        // Vũng Tàu không lên xe HCM thì đi xe D (cùng Phước Tân), rồi xe C.
        // Trạm linh động không lên xe cụm B (khác hướng): không vừa thì tính là dư người.
        rest.filter(isVungTau).forEach(g => put(best(g, [dCar]) ?? best(g, [cCar]) ?? most([dCar, cCar]), g));
        // Phước Tân: xe HCM nếu vừa, xe lớn cụm B, không thì xe còn nhiều chỗ nhất (phần dư bước 4 tách đi).
        const bigB = zoneVehicles[1].filter(v => caps[v] > DEFAULT_CAPACITY);
        phuocTan.forEach(g => put(best(g, [hcmCar]) ?? best(g, bigB) ?? most(), g));
        // Long Bình Tân / Bến Gỗ không lên xe HCM: xe C hoặc D, xe nào còn nhiều chỗ hơn.
        rest.filter(g => !isVungTau(g)).forEach(g => put(best(g, [cCar, dCar]) ?? most([cCar, dCar]), g));
        const over = load.reduce((n, l, v) => n + Math.max(0, l - caps[v]), 0);
        return { plan, over, hcmLoad: load[hcmCar], full: load.some((l, v) => l >= caps[v]) };
      };
      let pick: { plan: [number, T[]][]; score: number[] } | undefined;
      let moved = false;
      const choices = (cong11 ? [false, true] : [false]).flatMap(moveCong11 =>
        Array.from({ length: 1 << shared.length }, (_, mask) => ({ moveCong11, mask }))
      );
      for (const { moveCong11, mask } of choices) {
        const onHcm = shared.filter((_, i) => mask & (1 << i));
        // Trạm chọn lên xe HCM phải vừa nguyên trạm (02/12: Vũng Tàu 4 không vừa thì đi xe D, Phước Tân dư sang xe B).
        const extra = size(onHcm) + (moveCong11 ? cong11!.length : 0);
        if (extra && size(perVehicle[hcmCar]) + extra > caps[hcmCar]) continue;
        const { plan, over, hcmLoad, full } = simulate(onHcm, moveCong11);
        if (moveCong11 && (over || full)) continue;
        // Ưu tiên trạm xếp trước: bit cao cho trạm đứng đầu thứ tự.
        const priority = shared.reduce((n, _, i) => n + (mask & (1 << i) ? 1 << (shared.length - 1 - i) : 0), 0);
        const score = [over, full ? 1 : 0, moveCong11 ? 1 : 0, hcmLoad > caps[hcmCar] - 1 ? 1 : 0, -hcmLoad, -priority];
        const diff = pick ? score.findIndex((s, i) => s !== pick!.score[i]) : -1;
        if (!pick || (diff >= 0 && score[diff] < pick.score[diff])) {
          pick = { plan, score };
          moved = moveCong11;
        }
      }
      if (moved) perVehicle[bCar].splice(perVehicle[bCar].indexOf(cong11!), 1);
      for (const [v, g] of pick!.plan) {
        add(v, g);
        placed.add(g);
      }
    }
    // Đội 4 xe có xe 29 chỗ cho cụm B (17/12: 16 HCM, 29 B, 16 C, 16 D):
    // Phước Tân lên xe 29 chỗ cụm B; Long Bình Tân ưu tiên xe C (rồi D), Vũng Tàu và Bến Gỗ ưu tiên xe D (rồi C)
    // để xe C/D đón trọn trạm Biên Hòa nếu đủ chỗ, xe HCM chỉ chạy tuyến HCM.
    const bigB =
      !twoWay && hcmCar >= 0 && bCar >= 0 && caps[bCar] > DEFAULT_CAPACITY &&
      zoneVehicles[2].length === 1 && zoneVehicles[3].length === 1 &&
      small(hcmCar) && small(cCar) && small(dCar) &&
      new Set([hcmCar, bCar, cCar, dCar]).size === 4;
    if (bigB) {
      const targetFor = (name: string): number[] =>
        name === 'Phước Tân (Cây xăng Toàn Dung)' ? [bCar, dCar, hcmCar]
        : name === 'Ngã 3 Long Bình Tân' ? [cCar, dCar, hcmCar]
        : [dCar, cCar, hcmCar];
      for (const group of floaters) {
        const chosen = targetFor(floaterName(group)).find(v => room(v) >= group.length);
        if (chosen !== undefined) {
          add(chosen, group);
          placed.add(group);
        }
      }
    }
    if (twoSmallB) {
      for (const group of floaters) {
        const car = lbtToHcm(group) ? zoneVehicles[0][0] : b2;
        if (room(car) < group.length) continue;
        add(car, group);
        placed.add(group);
      }
    }
    // Ngày 3 xe 16 chỗ (21/12: HCM, B, C + D mỗi hướng một xe): trạm linh động đi xe đúng tuyến theo lịch trình,
    // không dồn cho đầy xe HCM; trạm nào không vừa thì theo quy tắc chung bên dưới.
    const threeSmall =
      !twoWay && hcmCar >= 0 && bCar >= 0 && zoneVehicles[2].length === 1 && zoneVehicles[3].length === 1 && cCar === dCar &&
      small(hcmCar) && small(bCar) && small(cCar) && new Set([hcmCar, bCar, cCar]).size === 3;
    if (threeSmall) {
      for (const group of floaters) {
        const name = floaterName(group);
        const car =
          name === 'Phước Tân (Cây xăng Toàn Dung)' ? bCar : name === 'Ngã 4 Vũng Tàu (Ajinomoto)' ? cCar : hcmCar;
        if (room(car) < group.length) continue;
        add(car, group);
        placed.add(group);
      }
    }
    // Xe 29 chỗ chở cụm C + D (18/12: 16 HCM, 16 B, 29 C+D): nếu Phước Tân vừa xe HCM và xe 29 chỗ đủ chỗ cho cả
    // Long Bình Tân + Bến Gỗ + Vũng Tàu thì Phước Tân lên xe HCM, các trạm còn lại lên hết xe 29 chỗ.
    const cBig =
      zoneVehicles[2].length === 1 && zoneVehicles[3].length === 1 &&
      zoneVehicles[2][0] === zoneVehicles[3][0] && caps[cCar] > DEFAULT_CAPACITY
        ? cCar
        : -1;
    if (!twoWay && !fourSmall && !bigB && hcmCar >= 0 && cBig >= 0) {
      const phuocTan = floaters.filter(g => floaterName(g) === 'Phước Tân (Cây xăng Toàn Dung)');
      const others = floaters.filter(g => floaterName(g) !== 'Phước Tân (Cây xăng Toàn Dung)');
      if (phuocTan.length && room(hcmCar) >= size(phuocTan) && room(cBig) >= size(others)) {
        phuocTan.forEach(g => { add(hcmCar, g); placed.add(g); });
        others.forEach(g => { add(cBig, g); placed.add(g); });
      }
    }
    for (const group of floaters) {
      if (placed.has(group)) continue;
      let chosen: number | undefined;
      // Ngày 2 xe: trạm linh động lên xe HCM trước, hết chỗ mới sang xe Biên Hòa.
      if (twoWay) chosen = fit(group, zoneVehicles[0]) ?? fit(group, zoneVehicles[1]);
      for (const target of twoWay ? [] : PHU_TROI_FLOATING_RULES[floaterName(group)] || []) {
        // _SPARE: chỉ lên nếu xe vẫn còn ít nhất một ghế trống sau khi đón cả trạm.
        chosen = fit(group, pool(target), target.endsWith('_SPARE') ? 1 : 0);
        // Bến Gỗ nhường xe HCM nếu lên đó thì trạm Vũng Tàu (đông hơn) không còn vừa (15/12: HCM 11 + Vũng Tàu 4 = 15).
        if (target === 'HCM_NAM_SPARE' && chosen !== undefined) {
          const left = room(chosen);
          const vungTau = floaters.find(g => !placed.has(g) && floaterName(g) === 'Ngã 4 Vũng Tàu (Ajinomoto)');
          if (vungTau && vungTau.length <= left && vungTau.length > left - group.length) chosen = undefined;
        }
        if (chosen !== undefined) break;
      }
      // Cụm B đi hai xe: Phước Tân lên nguyên trạm xe đầu, các trạm B nối tiếp theo lộ trình, không tách trạm nào (15/12).
      if (chosen === undefined && !twoWay && floaterName(group) === 'Phước Tân (Cây xăng Toàn Dung)') {
        const cars = zoneVehicles[1];
        const ownB = cars.length === 2 && cars.every(v => perVehicle[v].every(g => classOf(g) === 'B'));
        const layout: T[][][] = [[group], []];
        let k = 0;
        for (const g of by('B')) {
          if (k === 0 && size(layout[0]) + g.length > caps[cars[0]]) k = 1;
          layout[k].push(g);
        }
        if (ownB && cars.every((v, i) => size(layout[i]) <= caps[v])) {
          cars.forEach((v, i) => perVehicle[v].splice(0, perVehicle[v].length, ...layout[i]));
          continue;
        }
      }
      const real = vehicles.map((_, i) => i).filter(i => !vehicles[i].optional);
      const spare = vehicles.map((_, i) => i).filter(i => vehicles[i].optional);
      chosen ??= fit(group, real) ?? fit(group, spare);
      chosen ??= real.concat(spare).sort((a, b) => room(b) - room(a) || a - b)[0];
      add(chosen, group);
    }

    // Trạm lạ (không có trong bảng cấu hình): lên xe còn nhiều chỗ nhất, không bao giờ bị bỏ sót.
    for (const group of groups.filter(g => classOf(g) === null)) {
      const best = vehicles.map((_, i) => i).sort((a, b) => room(b) - room(a) || a - b)[0];
      add(best, group);
    }

    // 4) Quá sức chứa: chuyển người sang xe còn chỗ. Thứ tự xét: trạm linh động, trạm đi được xe cùng hướng,
    // cuối cùng trạm gần công ty nhất sang xe bất kỳ. Hết chỗ ở mọi xe thì đi taxi.
    const isFloater = (g: T[]) => classOf(g) === 'LINH_DONG';
    const directionOf = (g: T[]) => this.directionOfStation(g[0].tramXe || '');
    const distanceOf = (g: T[]) => this.distanceFromCompany(g[0].tramXe || '');
    // Trạm linh động đón đầu tiên; trạm Biên Hòa đi chung xe HCM đứng trước các trạm HCM (xếp tay 09/11).
    const positionOf = (g: T[], vehicle: number) => {
      if (isFloater(g)) return rankOf(g) - 2000;
      return zoneVehicles[0].includes(vehicle) && directionOf(g) === 'BH' ? rankOf(g) - 1000 : rankOf(g);
    };
    const sortGroups = (list: T[][], vehicle: number) => list.sort((a, b) => positionOf(a, vehicle) - positionOf(b, vehicle));
    const move = (from: number, group: T[], to: number, count: number) => {
      const moved = group.splice(group.length - count, count);
      if (!group.length) perVehicle[from].splice(perVehicle[from].indexOf(group), 1);
      const same = perVehicle[to].find(g => rankOf(g) === rankOf(moved));
      if (same) {
        same.push(...moved);
        same.splice(0, same.length, ...this.sortService.sortRegistrations(same));
      } else {
        perVehicle[to].push(moved);
      }
    };
    const leftover: T[] = [];
    perVehicle.forEach((vehicleGroups, vehicle) => {
      while (size(vehicleGroups) > caps[vehicle]) {
        const excess = size(vehicleGroups) - caps[vehicle];
        const targets = perVehicle
          .map((_, i) => i)
          .filter(i => i !== vehicle && room(i) > 0)
          .sort((a, b) => room(b) - room(a) || a - b);
        if (!targets.length) {
          const nearest = [...vehicleGroups].sort((a, b) => distanceOf(a) - distanceOf(b))[0];
          const count = Math.min(excess, nearest.length);
          leftover.push(...nearest.splice(nearest.length - count, count));
          if (!nearest.length) vehicleGroups.splice(vehicleGroups.indexOf(nearest), 1);
          continue;
        }

        const floating = vehicleGroups.filter(isFloater);
        if (floating.length) {
          // Ưu tiên chuyển nguyên trạm: trạm nhỏ nhất đủ giải quyết phần dư, không có thì trạm lớn nhất còn vừa.
          const whole = floating.filter(g => g.length <= room(targets[0]));
          const enough = whole.filter(g => g.length >= excess).sort((a, b) => a.length - b.length)[0];
          const wholeGroup = enough ?? whole.sort((a, b) => b.length - a.length)[0];
          // Không trạm nào chuyển nguyên được thì tách đúng số người dư từ trạm đông nhất
          // (02/12: Phước Tân 7 tách 2 người sang xe B, Vũng Tàu 4 giữ nguyên).
          const group = wholeGroup ?? [...floating].sort((a, b) => b.length - a.length)[0];
          move(vehicle, group, targets[0], wholeGroup ? group.length : Math.min(excess, group.length, room(targets[0])));
          continue;
        }

        const sameDirection = (g: T[]) => targets.filter(t => perVehicle[t].some(o => directionOf(o) === directionOf(g)));
        // Xe cùng hướng: chuyển trạm cuối lộ trình sang xe đang đón trạm gần nó nhất.
        const tail = sortGroups(vehicleGroups, vehicle).slice().reverse().find(g => sameDirection(g).length);
        if (tail) {
          const nearestStop = (t: number) => Math.min(...perVehicle[t].map(g => Math.abs(rankOf(g) - rankOf(tail))));
          const target = sameDirection(tail).sort((a, b) => nearestStop(a) - nearestStop(b))[0];
          move(vehicle, tail, target, Math.min(excess, tail.length, room(target)));
          continue;
        }

        const nearest = [...vehicleGroups].sort((a, b) => distanceOf(a) - distanceOf(b))[0];
        move(vehicle, nearest, targets[0], Math.min(excess, nearest.length, room(targets[0])));
      }
    });

    return { perVehicle: perVehicle.map((vehicleGroups, vehicle) => sortGroups(vehicleGroups, vehicle).flat()), leftover };
  }

  /**
   * @param capacities sức chứa từng xe theo thứ tự ưu tiên (vd. [15, 15, 15, 15]).
   *   Hết xe thì phần còn lại đi taxi: dưới 4 người taxi 4 chỗ, từ 4 người taxi 7 chỗ.
   */
  pack<T extends SortableRegistration>(registrations: T[], capacities: number[]): PackedVehicle<T>[] {
    const riders = registrations.filter(r => !this.isSelfCommute(r));
    const queue = this.groupByStation(this.sortService.sortRegistrations(riders));

    const vehicles: PackedVehicle<T>[] = [];
    const remaining = () => queue.reduce((sum, group) => sum + group.length, 0);
    const nextCapacity = () => capacities[vehicles.length] ?? taxiCapacityForCount(remaining());

    while (queue.length > 0) {
      const capacity = nextCapacity();
      const taken: T[] = [];
      while (queue.length > 0) {
        const group = queue[0];
        const room = capacity - taken.length;
        if (group.length <= room) {
          taken.push(...group);
          queue.shift();
        } else if (taken.length === 0) {
          // nhóm lớn hơn cả xe: buộc phải tách
          taken.push(...group.splice(0, room));
        } else {
          break;
        }
      }
      vehicles.push({ capacity, registrations: taken });
    }
    return vehicles;
  }

  private groupByStation<T extends SortableRegistration>(sorted: T[]): T[][] {
    const groups: T[][] = [];
    let lastKey: string | null = null;
    for (const reg of sorted) {
      // Trạm trong danh mục viết kiểu nào cũng là một trạm ("Ngã 4 Vũng tàu" = "Ngã 4 Vũng Tàu (Ajinomoto)", 15/12).
      const rank = this.sortService.stationRank(reg.tramXe || '');
      const key = rank < PHU_TROI_STATIONS.length ? `#${rank}` : this.sortService.fold(reg.tramXe || '');
      if (key !== lastKey) {
        groups.push([]);
        lastKey = key;
      }
      groups[groups.length - 1].push(reg);
    }
    return groups;
  }
}
