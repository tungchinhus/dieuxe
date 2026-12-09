import { Injectable, inject } from '@angular/core';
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

/** Collection Firestore chứa ý tưởng / đề xuất / quy luật người sắp xe ghi qua trợ lý. */
export const COLLECTION_GHI_NHAN = 'ghiNhanSapXe';

/**
 * Lưu và đọc ghi nhận của người sắp xe. Script scripts/phu-troi-chatbot.mjs kéo về
 * DataSapXe/ChatBotGhiNhan trên máy chủ dự án để lịch đối chiếu hằng ngày áp vào code.
 */
@Injectable({ providedIn: 'root' })
export class GhiNhanSapXeService {
  private firebase = inject(FirebaseService);

  /** Theo dõi realtime toàn bộ ghi nhận, mới nhất trước. */
  theoDoi(): Observable<GhiNhanSapXe[]> {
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
    const g = taoGhiNhan(noiDung, loai, nguoiGhi, new Date().toISOString(), nhanDang);
    const ref = await addDoc(collection(this.firebase.firestore, COLLECTION_GHI_NHAN), g);
    return ref.id;
  }

  async chot(g: GhiNhanSapXe, boi: string, ghiChu?: string): Promise<void> {
    const moi = chotGhiNhan(g, boi, new Date().toISOString(), ghiChu);
    await this.capNhat(g.id!, {
      trangThai: moi.trangThai,
      chotBoi: moi.chotBoi,
      chotLuc: moi.chotLuc,
      lichSu: moi.lichSu,
    });
  }

  async bo(g: GhiNhanSapXe, boi: string, ghiChu?: string): Promise<void> {
    const moi = boGhiNhan(g, boi, new Date().toISOString(), ghiChu);
    await this.capNhat(g.id!, { trangThai: moi.trangThai, lichSu: moi.lichSu });
  }

  /** Quy luật đang áp dụng, sinh từ docs/quy-luat-xep-xe-phu-troi.md (public/quy-luat-phu-troi.json). */
  async taiQuyLuat(): Promise<QuyLuatHienHanh[]> {
    try {
      const res = await fetch('quy-luat-phu-troi.json', { cache: 'no-cache' });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data?.quyLuat) ? data.quyLuat : [];
    } catch {
      return [];
    }
  }

  private async capNhat(id: string, data: Partial<GhiNhanSapXe>): Promise<void> {
    if (!id) throw new Error('Thiếu mã ghi nhận');
    await updateDoc(doc(this.firebase.firestore, `${COLLECTION_GHI_NHAN}/${id}`), data);
  }
}
