import { AfterViewChecked, Component, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { GhiNhanSapXeService } from '../../services/ghi-nhan-sap-xe.service';
import { AiKeySettingsService } from '../../services/ai-key-settings.service';
import { TroLyAiService } from '../../services/tro-ly-ai.service';
import { cauHuongDan, gopNhanDang } from '../../services/phu-troi-chatbot-ai';
import {
  GhiNhanSapXe,
  LoaiGhiNhan,
  NhanDangY,
  QuyLuatHienHanh,
  TEN_LOAI,
  TEN_TRANG_THAI,
  TrangThaiGhiNhan,
  nhanDangY,
  phanHoiBot,
  trinhBayQuyLuat,
  yDinhHoiQuyLuat,
} from '../../services/phu-troi-chatbot';

interface TinNhan {
  vai: 'nguoi' | 'bot';
  noiDung: string;
  luc: string;
}

type Tab = 'chat' | 'ghi-nhan' | 'quy-luat';

/**
 * Trợ lý sắp xe: người sắp xe gõ ý tưởng, đề xuất, chốt quy luật xếp xe phụ trội.
 * Nhận dạng ý bằng từ khoá (phu-troi-chatbot.ts). Khi người dùng đã nhập khóa Gemini
 * (menu tài khoản → "Khóa API Gemini") thì Gemini giúp hiểu ý và đối chiếu quy luật
 * (phu-troi-chatbot-ai.ts); chưa có khóa hoặc Gemini lỗi thì dùng từ khoá. Lưu và chốt luôn do người bấm.
 */
@Component({
  selector: 'app-tro-ly-sap-xe',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './tro-ly-sap-xe.component.html',
  styleUrl: './tro-ly-sap-xe.component.css',
})
export class TroLySapXeComponent implements AfterViewChecked, OnDestroy {
  @ViewChild('khungTin') private khungTin?: ElementRef<HTMLElement>;

  private auth = inject(AuthService);
  private service = inject(GhiNhanSapXeService);
  private aiKey = inject(AiKeySettingsService);
  private ai = inject(TroLyAiService);
  private dialog = inject(MatDialog);
  private sub?: Subscription;
  private daKhoiDong = false;
  private soTinDaCuon = 0;

  readonly TEN_LOAI = TEN_LOAI;
  readonly TEN_TRANG_THAI = TEN_TRANG_THAI;
  readonly LOAI: LoaiGhiNhan[] = ['y_tuong', 'de_xuat', 'chot'];
  readonly cheDoLocal = !!this.service.cheDoLocal;

  mo = signal(false);
  /** Đã có khóa Gemini trên trình duyệt này (cập nhật sau khi đóng hộp nhập khóa). */
  coKhoa = signal(this.aiKey.hasKey());
  dangNghi = signal(false);
  tab = signal<Tab>('chat');
  tinNhan = signal<TinNhan[]>([
    {
      vai: 'bot',
      noiDung:
        'Chào anh/chị. Gõ ý tưởng, đề xuất hay quy luật xếp xe muốn chốt, ví dụ:\n' +
        '• "Phước Tân nên đi xe HCM khi xe HCM còn chỗ (luật 9d)"\n' +
        '• "Chốt: ngày 3 xe thì xe 29 chỗ luôn về cụm C, như phiếu 01/12"\n' +
        'Tôi ghi lại để cập nhật vào cách xếp xe.',
      luc: this.gio(),
    },
  ]);
  nhap = '';
  /** Ý đang chờ người dùng bấm Lưu. */
  choLuu = signal<{ noiDung: string; nhan: NhanDangY; loai: LoaiGhiNhan } | null>(null);
  dangLuu = signal(false);
  ghiNhan = signal<GhiNhanSapXe[]>([]);
  quyLuat = signal<QuyLuatHienHanh[]>([]);
  loi = signal('');
  /** Mã ghi nhận đang chờ bấm "Chốt" lần hai. */
  xacNhanChot = signal<string | null>(null);
  locTrangThai = signal<TrangThaiGhiNhan | 'tat_ca'>('tat_ca');

  soChoQuyet = computed(() => this.ghiNhan().filter(g => g.trangThai === 'moi').length);
  dsLoc = computed(() => {
    const loc = this.locTrangThai();
    return loc === 'tat_ca' ? this.ghiNhan() : this.ghiNhan().filter(g => g.trangThai === loc);
  });

  toggle(): void {
    this.mo.update(v => !v);
    // Vai trò và khóa mặc định của admin chỉ biết sau khi đăng nhập xong, nên đọc lại mỗi lần mở.
    if (this.mo()) this.coKhoa.set(this.aiKey.hasKey());
    if (this.mo() && !this.daKhoiDong) this.khoiDong();
  }

  private khoiDong(): void {
    this.daKhoiDong = true;
    this.service.taiQuyLuat().then(ql => this.quyLuat.set(ql));
    this.sub = this.service.theoDoi().subscribe({
      next: ds => this.ghiNhan.set(ds),
      error: e => {
        // Lỗi (vd. đăng nhập chưa khôi phục xong) làm dừng listener: cho mở lại panel để thử lại.
        this.daKhoiDong = false;
        this.loi.set(`Không đọc được ghi nhận: ${e?.message ?? e}. Đóng rồi mở lại trợ lý để thử lại.`);
      },
    });
  }

  gui(): void {
    const text = this.nhap.trim();
    if (!text || this.dangNghi()) return;
    this.nhap = '';
    const nhan = nhanDangY(text);
    this.them('nguoi', text);
    // Hỏi xem quy luật: trả lời ngay bằng danh sách thật, không cần Gemini, không đòi lưu.
    const hoi = yDinhHoiQuyLuat(text);
    if (hoi) {
      this.them('bot', trinhBayQuyLuat(this.quyLuat(), hoi));
      return;
    }
    this.coKhoa.set(this.aiKey.hasKey());
    if (this.coKhoa()) {
      void this.guiVoiGemini(text, nhan);
      return;
    }
    this.them('bot', phanHoiBot(nhan, this.quyLuat()));
    this.choLuu.set({ noiDung: text, nhan, loai: nhan.loai });
  }

  /** Gemini hiểu ý; lỗi bất kỳ thì quay về nhận dạng từ khoá để không mất ý người dùng. */
  private async guiVoiGemini(text: string, tuKhoa: NhanDangY): Promise<void> {
    this.dangNghi.set(true);
    try {
      const ai = await this.ai.phanTich(text, this.quyLuat());
      if (ai.loai === 'hoi') {
        this.them('bot', ai.traLoi);
        return;
      }
      const nhan = gopNhanDang(tuKhoa, ai);
      this.them('bot', `${ai.traLoi}

${cauHuongDan(nhan.loai)}`);
      this.choLuu.set({ noiDung: text, nhan, loai: nhan.loai });
    } catch (e: any) {
      this.them(
        'bot',
        `${phanHoiBot(tuKhoa, this.quyLuat())}
(Gemini chưa trả lời được: ${e?.message ?? e}. Tạm dùng nhận dạng theo từ khoá.)`,
      );
      this.choLuu.set({ noiDung: text, nhan: tuKhoa, loai: tuKhoa.loai });
    } finally {
      this.dangNghi.set(false);
    }
  }

  moKhoaGemini(): void {
    import('../ai-key-settings/ai-key-settings.dialog').then(m => {
      this.dialog
        .open(m.AiKeySettingsDialog, { width: '460px' })
        .afterClosed()
        .subscribe(() => this.coKhoa.set(this.aiKey.hasKey()));
    });
  }

  doiLoai(loai: LoaiGhiNhan): void {
    const c = this.choLuu();
    if (c) this.choLuu.set({ ...c, loai });
  }

  async luu(): Promise<void> {
    const c = this.choLuu();
    if (!c || this.dangLuu()) return;
    this.dangLuu.set(true);
    this.loi.set('');
    try {
      const id = await this.service.luu(c.noiDung, c.loai, this.tenNguoi(), c.nhan);
      this.choLuu.set(null);
      this.them(
        'bot',
        c.loai === 'chot'
          ? `Đã lưu (mã ${id}). Mở tab "Đã ghi nhận" và bấm "Chốt" hai lần để xác nhận thành quy luật.`
          : `Đã lưu ${TEN_LOAI[c.loai].toLowerCase()} (mã ${id}).`,
      );
    } catch (e: any) {
      this.loi.set(`Lưu không được: ${e?.message ?? e}`);
    } finally {
      this.dangLuu.set(false);
    }
  }

  huyLuu(): void {
    this.choLuu.set(null);
    this.them('bot', 'Đã bỏ qua, không lưu.');
  }

  async chot(g: GhiNhanSapXe): Promise<void> {
    if (this.xacNhanChot() !== g.id) {
      this.xacNhanChot.set(g.id ?? null);
      return;
    }
    this.xacNhanChot.set(null);
    await this.thucHien(() => this.service.chot(g, this.tenNguoi()));
  }

  async bo(g: GhiNhanSapXe): Promise<void> {
    this.xacNhanChot.set(null);
    await this.thucHien(() => this.service.bo(g, this.tenNguoi()));
  }

  onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.gui();
    }
  }

  ngAfterViewChecked(): void {
    // Chỉ cuộn xuống khi có tin mới, để người dùng đọc lại tin cũ được.
    const el = this.khungTin?.nativeElement;
    const n = this.tinNhan().length;
    if (el && n !== this.soTinDaCuon) {
      el.scrollTop = el.scrollHeight;
      this.soTinDaCuon = n;
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private async thucHien(fn: () => Promise<void>): Promise<void> {
    this.loi.set('');
    try {
      await fn();
    } catch (e: any) {
      this.loi.set(e?.message ?? String(e));
    }
  }

  private tenNguoi(): string {
    const u = this.auth.getCurrentUser();
    return u?.fullName || u?.username || u?.email || 'không rõ';
  }

  private them(vai: TinNhan['vai'], noiDung: string): void {
    this.tinNhan.update(ds => [...ds, { vai, noiDung, luc: this.gio() }]);
  }

  private gio(): string {
    return new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }

  ngay(iso?: string): string {
    return iso ? new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '';
  }
}
