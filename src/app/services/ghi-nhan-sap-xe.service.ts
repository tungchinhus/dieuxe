import { Injectable, inject, isDevMode } from '@angular/core';
import { Observable } from 'rxjs';
import { addDoc, collection, doc, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { FirebaseService } from './firebase.service';
import {
  GhiNhanSapXe,
  LoaiGhiNhan,
  NhanDangY,
  QuyLuatHienHanh,
  boGhiNhan,
  chotGhiNhan,
  taoGhiNhan,
} from './phu-troi-chatbot';

/** Collection Firestore chứa ý tưởng / đề xuất / quy luật người sắp xe ghi qua trợ lý (chỉ bản Firebase). */
export const COLLECTION_GHI_NHAN = 'ghiNhanSapXe';

/**
 * Lưu và đọc ghi nhận của người sắp xe.
 * - Bản dev (ng serve, isDevMode): gọi server local `node scripts/phu-troi-chatbot.mjs phuc-vu` qua /api
 *   (proxy.conf.json), ghi thẳng vào DataSapXe/ChatBotGhiNhan. Không đụng Firebase.
 * - Bản build production: Firestore collection ghiNhanSapXe (cần deploy firestore.rules trước khi dùng).
 */
@Injectable({ providedIn: 'root' })
export class GhiNhanSapXeService {
  private firebase = inject(FirebaseService);
  /** true: dùng server local. */
  readonly cheDoLocal = isDevMode();
  private static readonly CHU_KY_LOCAL_MS = 5000;

  /** Theo dõi toàn bộ ghi nhận, mới nhất trước (local: hỏi lại mỗi 5 giây và ngay sau mỗi thao tác). */
  theoDoi(): Observable<GhiNhanSapXe[]> {
    if (this.cheDoLocal) {
      return new Observable<GhiNhanSapXe[]>(obs => {
        let dung = false;
        const tai = () =>
          this.api<GhiNhanSapXe[]>('GET', '/api/ghi-nhan').then(
            ds => !dung && obs.next(ds),
            e => !dung && obs.error(e),
          );
        this.taiLaiLocal = tai;
        tai();
        const t = setInterval(tai, GhiNhanSapXeService.CHU_KY_LOCAL_MS);
        return () => {
          dung = true;
          clearInterval(t);
          this.taiLaiLocal = undefined;
        };
      });
    }
    const q = query(collection(this.firebase.firestore, COLLECTION_GHI_NHAN), orderBy('taoLuc', 'desc'));
    return new Observable<GhiNhanSapXe[]>(obs =>
      onSnapshot(
        q,
        snap => obs.next(snap.docs.map(d => ({ ...(d.data() as GhiNhanSapXe), id: d.id }))),
        err => obs.error(err),
      ),
    );
  }

  async luu(noiDung: string, loai: LoaiGhiNhan, nguoiGhi: string, nhanDang?: NhanDangY): Promise<string> {
    if (this.cheDoLocal) {
      const g = await this.api<GhiNhanSapXe>('POST', '/api/ghi-nhan', { noiDung, loai, nguoiGhi });
      this.taiLaiLocal?.();
      return g.id!;
    }
    const g = taoGhiNhan(noiDung, loai, nguoiGhi, new Date().toISOString(), nhanDang);
    const ref = await addDoc(collection(this.firebase.firestore, COLLECTION_GHI_NHAN), g);
    return ref.id;
  }

  async chot(g: GhiNhanSapXe, boi: string, ghiChu?: string): Promise<void> {
    if (this.cheDoLocal) return this.hanhDongLocal(g, 'chot', boi, ghiChu);
    const moi = chotGhiNhan(g, boi, new Date().toISOString(), ghiChu);
    await this.capNhat(g.id!, { trangThai: moi.trangThai, chotBoi: moi.chotBoi, chotLuc: moi.chotLuc, lichSu: moi.lichSu });
  }

  async bo(g: GhiNhanSapXe, boi: string, ghiChu?: string): Promise<void> {
    if (this.cheDoLocal) return this.hanhDongLocal(g, 'bo', boi, ghiChu);
    const moi = boGhiNhan(g, boi, new Date().toISOString(), ghiChu);
    await this.capNhat(g.id!, { trangThai: moi.trangThai, lichSu: moi.lichSu });
  }

  /** Quy luật đang áp dụng: local đọc thẳng docs qua server; bản build đọc public/quy-luat-phu-troi.json. */
  async taiQuyLuat(): Promise<QuyLuatHienHanh[]> {
    try {
      const data = this.cheDoLocal
        ? await this.api<{ quyLuat: QuyLuatHienHanh[] }>('GET', '/api/quy-luat')
        : await (await fetch('quy-luat-phu-troi.json', { cache: 'no-cache' })).json();
      return Array.isArray(data?.quyLuat) ? data.quyLuat : [];
    } catch {
      return [];
    }
  }

  private taiLaiLocal?: () => void;

  private async hanhDongLocal(g: GhiNhanSapXe, hanhDong: 'chot' | 'bo', boi: string, ghiChu?: string): Promise<void> {
    await this.api('POST', `/api/ghi-nhan/${encodeURIComponent(g.id!)}/${hanhDong}`, { boi, ghiChu });
    this.taiLaiLocal?.();
  }

  private async api<T>(method: 'GET' | 'POST', url: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-cache',
      });
    } catch {
      throw new Error('Không kết nối được server trợ lý local. Chạy: npm run dev:tro-ly');
    }
    const text = await res.text();
    let data: any;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new Error('Server trợ lý local chưa chạy (chạy: npm run dev:tro-ly)');
    }
    // Proxy của ng serve trả 500/502/504 (không kèm {loi}) khi server lưu ghi nhận ở cổng 4320 chưa chạy.
    if (!res.ok) {
      if (!data?.loi && [500, 502, 503, 504].includes(res.status)) {
        throw new Error('Server lưu ghi nhận (cổng 4320) chưa chạy. Chạy: npm run dev:tro-ly');
      }
      throw new Error(data?.loi ?? `Lỗi ${res.status}`);
    }
    return data as T;
  }

  private async capNhat(id: string, data: Partial<GhiNhanSapXe>): Promise<void> {
    if (!id) throw new Error('Thiếu mã ghi nhận');
    await updateDoc(doc(this.firebase.firestore, `${COLLECTION_GHI_NHAN}/${id}`), data);
  }
}
