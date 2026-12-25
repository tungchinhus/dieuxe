import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FirestoreService } from '../../services/firestore.service';
import { buildOvertimeXlsx } from '../../services/phu-troi-excel-layout';
import { formatOvertimeDate } from '../../services/phu-troi-overtime-blocks';
import { PhuTroiVehicleRoutePdfService } from '../../services/phu-troi-vehicle-route-pdf.service';
import {
  dateOfDay,
  importWeekendFiles,
  readWeekendWorkbook,
  saturdayOf,
  WeekendDay,
  WeekendFileReport,
  WeekendPerson,
  WeekendSheet,
} from '../../services/cuoi-tuan-import';
import {
  assignWeekendVehicles,
  buildWeekendBlocks,
  capacityFor,
  planWeekendDay,
  sortTrip,
  WeekendPlan,
  WeekendTrip,
  WeekendVehicle,
  weekendVehicles,
} from '../../services/cuoi-tuan-xep-xe';

/**
 * Luồng đi làm thứ 7, chủ nhật: chọn file các phòng → xem và chỉnh chuyến xe từng ngày → xuất Excel / PDF.
 * Chỉ đọc danh mục xe từ Firebase; danh sách đi làm giữ trên màn hình, không lưu lên Firebase.
 */
@Component({
  selector: 'app-di-lam-cuoi-tuan',
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule, MatSnackBarModule],
  templateUrl: './di-lam-cuoi-tuan.component.html',
  styleUrl: './di-lam-cuoi-tuan.component.css',
})
export class DiLamCuoiTuanComponent implements OnInit {
  readonly days: { key: WeekendDay; label: string }[] = [
    { key: 'T7', label: 'Thứ 7' },
    { key: 'CN', label: 'Chủ nhật' },
  ];
  day: WeekendDay = 'T7';
  saturday = saturdayOf(new Date());
  vehicles: WeekendVehicle[] = [];
  reports: WeekendFileReport[] = [];
  plans: Record<WeekendDay, WeekendPlan> | null = null;
  busy = false;
  /** Đã chỉnh tay (chuyển người, đổi xe, thêm xe) sau lần xếp gần nhất. */
  private edited = false;
  private files: { fileName: string; sheets: WeekendSheet[] }[] = [];

  constructor(
    private firestoreService: FirestoreService,
    private pdfService: PhuTroiVehicleRoutePdfService,
    private snackBar: MatSnackBar
  ) {}

  async ngOnInit(): Promise<void> {
    try {
      this.vehicles = weekendVehicles(await this.firestoreService.getAllXeDuaDon());
    } catch (error) {
      console.error('Không tải được danh mục xe:', error);
      this.notify('Không tải được danh mục xe, các chuyến sẽ để "chưa gán xe".');
    }
    if (this.plans) this.assignVehicles();
  }

  get plan(): WeekendPlan | null {
    return this.plans?.[this.day] ?? null;
  }

  get saturdayInput(): string {
    const d = this.saturday;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  dateOf(day: WeekendDay): Date {
    return dateOfDay(this.saturday, day);
  }

  peopleCount(day: WeekendDay): number {
    const plan = this.plans?.[day];
    if (!plan) return 0;
    return this.riderCount(plan) + plan.unknown.length + plan.shift.length + plan.selfCommute.length;
  }

  riderCount(plan: WeekendPlan): number {
    return plan.trips.reduce((n, trip) => n + trip.riders.length, 0);
  }

  /** Chọn ngày nào cũng quy về thứ 7 của cuối tuần đó, rồi đọc lại các file đã chọn. */
  onDateChange(input: HTMLInputElement): void {
    if (input.value && this.canRebuild()) {
      const [y, m, d] = input.value.split('-').map(Number);
      this.saturday = saturdayOf(new Date(y, m - 1, d));
      this.rebuild();
    }
    input.value = this.saturdayInput;
  }

  async onFiles(input: HTMLInputElement): Promise<void> {
    const chosen = Array.from(input.files || []);
    input.value = '';
    if (!chosen.length || !this.canRebuild()) return;
    this.busy = true;
    const failed: string[] = [];
    try {
      for (const file of chosen) {
        try {
          const sheets = readWeekendWorkbook(new Uint8Array(await file.arrayBuffer()));
          let fileName = file.name;
          const sameName = this.files.some(f => f.fileName === fileName);
          if (sameName && !confirm(`Đã có file "${fileName}". Bấm OK để thay bản cũ, Hủy để giữ cả hai (file của phòng khác).`)) {
            for (let n = 2; this.files.some(f => f.fileName === fileName); n++) fileName = `${file.name} (${n})`;
          }
          this.files = [...this.files.filter(f => f.fileName !== fileName), { fileName, sheets }];
        } catch (error) {
          console.error(`Không đọc được ${file.name}:`, error);
          failed.push(file.name);
        }
      }
      this.rebuild();
    } finally {
      this.busy = false;
    }
    if (failed.length) this.notify(`Không đọc được: ${failed.join(', ')}`);
  }

  removeFile(fileName: string): void {
    if (!this.canRebuild()) return;
    this.files = this.files.filter(f => f.fileName !== fileName);
    this.rebuild();
  }

  /** Đọc lại file là xếp lại từ đầu, nên hỏi trước khi bỏ các chỉnh tay. */
  private canRebuild(): boolean {
    return !this.edited || confirm('Danh sách sẽ được xếp lại từ đầu, các chỉnh tay của cả hai ngày sẽ mất. Tiếp tục?');
  }

  private rebuild(): void {
    this.edited = false;
    if (!this.files.length) {
      this.plans = null;
      this.reports = [];
      return;
    }
    const { people, reports } = importWeekendFiles(this.files, this.saturday);
    this.reports = reports;
    this.plans = { T7: planWeekendDay(people.T7), CN: planWeekendDay(people.CN) };
    this.assignVehicles();
  }

  private assignVehicles(): void {
    for (const { key } of this.days) assignWeekendVehicles(this.plans![key].trips, this.vehicles);
  }

  seatsOf(trip: WeekendTrip): number {
    return trip.vehicle?.capacity ?? capacityFor(trip.riders.length);
  }

  isTaken(vehicle: WeekendVehicle, trip: WeekendTrip): boolean {
    return !!this.plan?.trips.some(t => t !== trip && t.vehicle?.id === vehicle.id);
  }

  setVehicle(trip: WeekendTrip, id: string): void {
    this.edited = true;
    trip.vehicle = this.vehicles.find(v => v.id === id) ?? null;
  }

  addTrip(): void {
    this.edited = true;
    const trips = this.plan!.trips;
    let n = 1;
    while (trips.some(t => t.route === `XE THÊM ${n}`)) n++;
    trips.push({ route: `XE THÊM ${n}`, riders: [], vehicle: null });
  }

  /** Chuyển một người (hoặc cả trạm của người đó) sang chuyến khác; from là danh sách đang chứa người đó. */
  move(person: WeekendPerson, from: WeekendPerson[], route: string, wholeStation = false): void {
    const target = this.plan?.trips.find(t => t.route === route);
    if (!target || target.riders === from) return;
    this.edited = true;
    const moving = wholeStation ? from.filter(p => p.tramXe === person.tramXe) : [person];
    for (const p of moving) from.splice(from.indexOf(p), 1);
    target.riders = sortTrip(route, [...target.riders, ...moving]);
  }

  exportExcel(): void {
    const { blocks, title, date, fileName } = this.sheet();
    const content = buildOvertimeXlsx(`Di lam ${this.day}`, formatOvertimeDate(date), blocks, title);
    const url = URL.createObjectURL(
      new Blob([content as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async exportPdf(): Promise<void> {
    this.busy = true;
    try {
      const { blocks, title, date, fileName } = this.sheet();
      await this.pdfService.exportBlocksPdf(blocks, date, `${fileName}.pdf`, title);
    } catch (error) {
      console.error('Lỗi xuất PDF:', error);
      this.notify('Có lỗi khi tạo file PDF.');
    } finally {
      this.busy = false;
    }
  }

  private sheet() {
    const date = this.dateOf(this.day);
    const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    return {
      blocks: buildWeekendBlocks(this.plan!),
      title: `DANH SÁCH ĐI LÀM ${this.day === 'T7' ? 'THỨ 7' : 'CHỦ NHẬT'}`,
      date,
      fileName: `DS_DI_LAM_${this.day}_${stamp}`,
    };
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Đóng', { duration: 6000, horizontalPosition: 'right', verticalPosition: 'top' });
  }
}
