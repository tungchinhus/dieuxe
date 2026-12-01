import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RouteDetailService } from './route-detail.service';
import { StationRouteMappingService } from './station-route-mapping.service';
import { RouteDetail } from '../models/route-detail.model';

export interface StationRouteMapping {
  stationName: string;
  routeCode: string;
  order: number;
}

export interface RouteStationOrder {
  routeCode: string;
  stations: Map<string, number>;
}

@Injectable({
  providedIn: 'root'
})
export class DataCacheService {
  private routeDetailsCache: RouteDetail[] = [];
  private stationRouteMappingCache: Map<string, string> = new Map();
  private routeStationOrderCache: Map<string, Map<string, number>> = new Map();
  private isLoaded = false;
  private loadingPromise: Promise<void> | null = null;

  constructor(
    private routeDetailService: RouteDetailService,
    private stationRouteMappingService: StationRouteMappingService
  ) {}

  /**
   * Load tất cả dữ liệu từ Firestore một lần duy nhất.
   * Các lần gọi đồng thời sẽ chờ cùng một Promise, không đọc Firestore lại.
   */
  async loadAllData(): Promise<void> {
    if (this.isLoaded) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = this._doLoad();
    return this.loadingPromise;
  }

  private async _doLoad(): Promise<void> {
    try {
      // Một lần đọc duy nhất chiTietTuyenDuong
      this.routeDetailsCache = await firstValueFrom(this.routeDetailService.getRouteDetails());

      // Nạp StationRouteMappingService từ dữ liệu đã có — không đọc Firestore lần 2
      this.stationRouteMappingService.initFromData(this.routeDetailsCache);
      this.stationRouteMappingCache = this.stationRouteMappingService.getStationRouteMap();

      this.buildRouteStationOrderCache();
      this.isLoaded = true;
    } catch (error) {
      this.loadingPromise = null; // cho phép retry nếu bị lỗi
      throw error;
    }
  }

  /**
   * Build route station order cache từ route details
   */
  private buildRouteStationOrderCache(): void {
    this.routeStationOrderCache.clear();

    this.routeDetailsCache.forEach(detail => {
      if (!this.routeStationOrderCache.has(detail.maTuyenXe)) {
        this.routeStationOrderCache.set(detail.maTuyenXe, new Map());
      }

      const routeMap = this.routeStationOrderCache.get(detail.maTuyenXe)!;
      routeMap.set(detail.tenDiemDon, detail.thuTu);
      routeMap.set(this.normalizeStationName(detail.tenDiemDon), detail.thuTu);
    });
  }

  /**
   * Get route for station từ cache
   */
  getRouteForStation(stationName: string): string | null {
    if (!this.isLoaded) return null;
    return this.stationRouteMappingCache.get(stationName)
      || this.stationRouteMappingCache.get(this.normalizeStationName(stationName))
      || this.stationRouteMappingCache.get(stationName.toLowerCase())
      || null;
  }

  /**
   * Get station order trong route từ cache
   */
  getStationOrderInRoute(routeCode: string, stationName: string): number | null {
    if (!this.isLoaded) return null;

    const routeMap = this.routeStationOrderCache.get(routeCode);
    if (!routeMap) {
      return null;
    }

    return routeMap.get(stationName) || routeMap.get(this.normalizeStationName(stationName)) || null;
  }

  /**
   * Get all route details từ cache
   */
  getRouteDetails(): RouteDetail[] {
    if (!this.isLoaded) return [];
    return [...this.routeDetailsCache];
  }

  getAllRoutes(): string[] {
    if (!this.isLoaded) return [];
    return Array.from(new Set(this.routeDetailsCache.map(detail => detail.maTuyenXe)));
  }

  getStationsForRoute(routeCode: string): string[] {
    if (!this.isLoaded) return [];
    return this.routeDetailsCache
      .filter(detail => detail.maTuyenXe === routeCode)
      .map(detail => detail.tenDiemDon);
  }

  /**
   * Check if data is loaded
   */
  isDataLoaded(): boolean {
    return this.isLoaded;
  }

  /**
   * Clear cache (for testing or refresh)
   */
  clearCache(): void {
    this.routeDetailsCache = [];
    this.stationRouteMappingCache.clear();
    this.routeStationOrderCache.clear();
    this.isLoaded = false;
    this.loadingPromise = null;
  }

  /**
   * Normalize station name for better matching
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
