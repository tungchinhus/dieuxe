import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { PREDEFINED_ROLES } from '../models/user.model';

export type NguonKhoa = 'ca-nhan' | 'mac-dinh' | 'khong';

/**
 * Khóa API Gemini do từng người dùng tự nhập (menu tài khoản → "Khóa API Gemini").
 *
 * - Khóa cá nhân chỉ lưu trong localStorage của trình duyệt này, theo tài khoản đang đăng nhập;
 *   không ghi vào Firestore, không nằm trong mã nguồn hay bản build.
 * - Khóa MẶC ĐỊNH chỉ dành cho tài khoản admin / super admin: đọc từ file `ai-default.local.json`
 *   trong thư mục public (đã gitignore, chỉ có trên máy dev). Khóa cá nhân luôn được ưu tiên.
 *   File này không có trong repo nên bản deploy build từ code đã commit không chứa khóa.
 */
@Injectable({ providedIn: 'root' })
export class AiKeySettingsService {
  private static readonly PREFIX = 'dieuxe.ai.geminiKey.';
  static readonly FILE_MAC_DINH = 'ai-default.local.json';
  private auth = inject(AuthService);
  private macDinh = '';

  constructor() {
    void this.napMacDinh();
  }

  /** Đọc khóa mặc định (nếu file có). Lỗi hoặc không có file thì bỏ qua, không báo gì. */
  async napMacDinh(): Promise<void> {
    try {
      const res = await fetch(AiKeySettingsService.FILE_MAC_DINH, { cache: 'no-store' });
      if (!res.ok) return;
      this.macDinh = AiKeySettingsService.docKhoaMacDinh(await res.text());
    } catch {
      /* không có file mặc định */
    }
  }

  /** Lấy khóa từ nội dung file mặc định; trả '' nếu không đúng dạng (vd. trang HTML thay cho file). */
  static docKhoaMacDinh(text: string): string {
    try {
      const o = JSON.parse(text);
      return typeof o?.geminiApiKey === 'string' ? AiKeySettingsService.clean(o.geminiApiKey) : '';
    } catch {
      return '';
    }
  }

  getKey(): string {
    return this.khoaCaNhan() || (this.laAdmin() ? this.macDinh : '');
  }

  hasKey(): boolean {
    return this.getKey().length > 0;
  }

  /** Khóa đang dùng là của cá nhân, mặc định của admin, hay chưa có. */
  nguon(): NguonKhoa {
    if (this.khoaCaNhan()) return 'ca-nhan';
    return this.laAdmin() && this.macDinh ? 'mac-dinh' : 'khong';
  }

  /** Lưu khóa cá nhân (đã cắt khoảng trắng); trả về false nếu để trống. */
  setKey(key: string): boolean {
    const clean = AiKeySettingsService.clean(key);
    if (!clean) return false;
    localStorage.setItem(this.storageKey(), clean);
    return true;
  }

  /** Xoá khóa cá nhân. Admin xoá xong sẽ quay về khóa mặc định (nếu có). */
  clearKey(): void {
    try {
      localStorage.removeItem(this.storageKey());
    } catch {
      /* trình duyệt chặn localStorage: không có gì để xoá */
    }
  }

  /** Bỏ khoảng trắng và dấu nháy khi người dùng dán cả chuỗi từ file cấu hình. */
  static clean(key: string): string {
    return String(key || '').trim().replace(/^["']|["']$/g, '').trim();
  }

  /** Hiển thị khóa đã lưu mà không lộ toàn bộ: 4 ký tự đầu và 4 ký tự cuối. */
  static mask(key: string): string {
    if (!key) return '';
    if (key.length <= 10) return '••••••';
    return `${key.slice(0, 4)}••••${key.slice(-4)}`;
  }

  private khoaCaNhan(): string {
    try {
      return (localStorage.getItem(this.storageKey()) || '').trim();
    } catch {
      return '';
    }
  }

  private laAdmin(): boolean {
    const roles = this.auth.getCurrentUser()?.roles ?? [];
    return roles.includes(PREDEFINED_ROLES.ADMIN) || roles.includes(PREDEFINED_ROLES.SUPER_ADMIN);
  }

  private storageKey(): string {
    const user = this.auth.getCurrentUser();
    const id = (user?.email || user?.id || 'khach').toLowerCase();
    return AiKeySettingsService.PREFIX + id;
  }
}
