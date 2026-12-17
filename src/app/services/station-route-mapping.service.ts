import { Injectable } from '@angular/core';
import { RouteDetailService } from './route-detail.service';
import { RouteDetail } from '../models/route-detail.model';
import { canonicalStationName } from './phu-troi-station-zones';

@Injectable({
  providedIn: 'root'
})
export class StationRouteMappingService {
  private stationRouteMap: Map<string, string> = new Map();
  private routeDetails: RouteDetail[] = [];
  private isLoaded = false;
  private isLoading = false;

  constructor(private routeDetailService: RouteDetailService) {}

  /**
   * Khởi tạo mapping từ dữ liệu đã load sẵn (không đọc Firestore).
   * Dùng bởi DataCacheService để tránh đọc chiTietTuyenDuong lần 2.
   */
  initFromData(routeDetails: RouteDetail[]): void {
    this.routeDetails = routeDetails;
    this.stationRouteMap.clear();
    routeDetails.forEach(detail => {
      this.stationRouteMap.set(detail.tenDiemDon.toLowerCase(), detail.maTuyenXe);
      this.stationRouteMap.set(this.normalizeStationName(detail.tenDiemDon), detail.maTuyenXe);
      this.stationRouteMap.set(this.normalizeStationName(canonicalStationName(detail.tenDiemDon)), detail.maTuyenXe);
    });
    this.isLoaded = true;
    this.isLoading = false;
  }

  /**
   * Load dữ liệu từ Firebase collection "chiTietTuyenDuong".
   * Chỉ dùng khi gọi độc lập (không qua DataCacheService).
   */
  async loadStationRouteMapping(): Promise<void> {
    if (this.isLoaded) return;

    if (this.isLoading) {
      while (this.isLoading) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return;
    }

    this.isLoading = true;
    try {
      this.routeDetails = await this.routeDetailService.getRouteDetails().toPromise() || [];
      this.routeDetails.forEach(detail => {
        this.stationRouteMap.set(detail.tenDiemDon.toLowerCase(), detail.maTuyenXe);
        this.stationRouteMap.set(this.normalizeStationName(detail.tenDiemDon), detail.maTuyenXe);
        this.stationRouteMap.set(this.normalizeStationName(canonicalStationName(detail.tenDiemDon)), detail.maTuyenXe);
      });
      this.isLoaded = true;
    } catch (error) {
      console.error('StationRouteMappingService - Error loading from Firebase:', error);
      this.isLoaded = false;
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Lấy mã tuyến cho một trạm cụ thể
   */
  getRouteForStation(stationName: string): string | null {
    if (!this.isLoaded) return null;
    const normalizedStation = this.normalizeStationName(stationName);
    const canonicalNormalized = this.normalizeStationName(canonicalStationName(stationName));
    return (
      this.stationRouteMap.get(normalizedStation) ||
      this.stationRouteMap.get(canonicalNormalized) ||
      this.stationRouteMap.get(stationName.toLowerCase()) ||
      null
    );
  }

  isStationInRoute(stationName: string, routeCode: string): boolean {
    return this.getRouteForStation(stationName) === routeCode;
  }

  getOfficialStationsForRoute(routeCode: string): string[] {
    if (!this.isLoaded) return [];
    return this.routeDetails
      .filter(detail => detail.maTuyenXe === routeCode)
      .sort((a, b) => (a.thuTu || 0) - (b.thuTu || 0))
      .map(detail => detail.tenDiemDon);
  }

  getStationsForRoute(routeCode: string): string[] {
    if (!this.isLoaded) return [];
    return this.routeDetails
      .filter(detail => detail.maTuyenXe === routeCode)
      .sort((a, b) => (a.thuTu || 0) - (b.thuTu || 0))
      .map(detail => detail.tenDiemDon);
  }

  sortEmployeesByStationOrder(employees: any[], routeCode: string): any[] {
    if (!this.isLoaded) return employees;
    const stationOrderMap = new Map<string, number>();
    this.routeDetails
      .filter(detail => detail.maTuyenXe === routeCode)
      .forEach(detail => {
        stationOrderMap.set(detail.tenDiemDon.toLowerCase(), detail.thuTu || 0);
        stationOrderMap.set(this.normalizeStationName(detail.tenDiemDon), detail.thuTu || 0);
        stationOrderMap.set(this.normalizeStationName(canonicalStationName(detail.tenDiemDon)), detail.thuTu || 0);
      });
    return employees.sort((a, b) => {
      const orderA =
        stationOrderMap.get(a.tramXe?.toLowerCase()) ||
        stationOrderMap.get(this.normalizeStationName(a.tramXe)) ||
        stationOrderMap.get(this.normalizeStationName(canonicalStationName(a.tramXe))) ||
        999;
      const orderB =
        stationOrderMap.get(b.tramXe?.toLowerCase()) ||
        stationOrderMap.get(this.normalizeStationName(b.tramXe)) ||
        stationOrderMap.get(this.normalizeStationName(canonicalStationName(b.tramXe))) ||
        999;
      return orderA - orderB;
    });
  }

  getAllRouteDetails(): RouteDetail[] {
    if (!this.isLoaded) return [];
    return [...this.routeDetails];
  }

  /**
   * Get the station route mapping map (for internal use by other services)
   */
  getStationRouteMap(): Map<string, string> {
    return this.stationRouteMap;
  }

  /**
   * Normalize tên trạm để matching tốt hơn
   */
  private normalizeStationName(stationName: string): string {
    if (!stationName) return '';
    
    return stationName
      .toLowerCase()
      .trim()
      .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
      .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
      .replace(/[ìíịỉĩ]/g, 'i')
      .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
      .replace(/[ùúụủũưừứựửữ]/g, 'u')
      .replace(/[ỳýỵỷỹ]/g, 'y')
      .replace(/đ/g, 'd')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
