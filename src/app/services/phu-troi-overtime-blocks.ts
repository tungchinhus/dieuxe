import { isPersonName, normalizePhone, parseEndTime, parseTime } from './excel-import-sanitize';
import type { OvertimeSheetBlock } from './phu-troi-excel-layout';
import { PackingAssignment, PhuTroiVehiclePackingService } from './phu-troi-vehicle-packing.service';
import { PhuTroiVehicleRouteSortService } from './phu-troi-vehicle-route-sort.service';

const SELF_COMMUTE_ROUTE = 'TỰ TÚC';

export interface OvertimeRegistration {
  hoTen?: string;
  tramXe?: string;
  dienThoai?: string;
  thoiGianBatDau?: string;
  thoiGianKetThuc?: string;
}

export function formatOvertimeDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Ngày ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/**
 * Nội dung phiếu phụ trội, dùng chung cho Excel và PDF để hai file luôn giống nhau:
 * - Mỗi XE một khối (xếp người theo phu-troi-vehicle-packing.service.ts), thiếu ghế thì có khối taxi
 * - Người đi tự túc không lên xe, liệt kê riêng ở khối cuối
 */
export function buildOvertimeBlocks(
  routeGroups: { routeName: string; registrations?: OvertimeRegistration[] }[],
  assignments: PackingAssignment[],
  packing: PhuTroiVehiclePackingService,
  sort: PhuTroiVehicleRouteSortService
): OvertimeSheetBlock[] {
  // Bỏ dòng rác không phải tên người (vd. "(2)").
  const routes = routeGroups.map(route => ({
    routeName: route.routeName,
    registrations: (route.registrations || []).filter(reg => isPersonName(reg.hoTen)),
  }));

  const blocks: OvertimeSheetBlock[] = [];
  const addBlock = (regs: OvertimeRegistration[], header: string): void => {
    blocks.push({
      header,
      rows: regs.map(reg => ({
        hoTen: String(reg.hoTen || '').trim(),
        tramXe: sort.stationName(String(reg.tramXe || '')),
        // Dữ liệu cũ có thể lệch cột: SĐT là tên trạm, giờ là "42:00" → để trống / dùng giờ mặc định.
        dienThoai: normalizePhone(reg.dienThoai),
        tu: parseTime(reg.thoiGianBatDau) || '15:45',
        den: parseEndTime(reg.thoiGianKetThuc) || '19:00',
      })),
    });
  };

  for (const load of packing.planFromAssignments(routes, assignments)) {
    const vehicle = load.plateDisplay.replace(/^(\d{2})C\s*-/i, '$1 chỗ -');
    addBlock(
      load.registrations,
      load.isTaxi
        ? `TUYẾN: TAXI | Xe: ${vehicle}`
        : `TUYẾN: ${load.routeLabel} | Tài xế: ${load.driverName} | SĐT: ${load.driverPhone} | Xe: ${vehicle}`
    );
  }

  const selfRegs = routes.flatMap(route =>
    route.routeName === SELF_COMMUTE_ROUTE
      ? route.registrations
      : route.registrations.filter(reg => packing.isSelfCommute(reg))
  );
  if (selfRegs.length) {
    addBlock(sort.sortRegistrations(selfRegs), `TUYẾN: ${SELF_COMMUTE_ROUTE}`);
  }

  return blocks;
}
