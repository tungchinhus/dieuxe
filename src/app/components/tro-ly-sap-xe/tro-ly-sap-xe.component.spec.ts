import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { GhiNhanSapXeService } from '../../services/ghi-nhan-sap-xe.service';
import { AiKeySettingsService } from '../../services/ai-key-settings.service';
import { TroLyAiService } from '../../services/tro-ly-ai.service';
import { GhiNhanSapXe, taoGhiNhan } from '../../services/phu-troi-chatbot';
import { TroLySapXeComponent } from './tro-ly-sap-xe.component';

describe('TroLySapXeComponent', () => {
  let fixture: ComponentFixture<TroLySapXeComponent>;
  let comp: TroLySapXeComponent;
  let stream: Subject<GhiNhanSapXe[]>;
  let service: jasmine.SpyObj<GhiNhanSapXeService>;
  let ai: jasmine.SpyObj<TroLyAiService>;
  let coKhoa: boolean;

  beforeEach(async () => {
    stream = new Subject<GhiNhanSapXe[]>();
    service = jasmine.createSpyObj<GhiNhanSapXeService>('GhiNhanSapXeService', ['theoDoi', 'luu', 'chot', 'bo', 'taiQuyLuat']);
    coKhoa = false;
    ai = jasmine.createSpyObj<TroLyAiService>('TroLyAiService', ['phanTich']);
    service.theoDoi.and.returnValue(stream.asObservable());
    service.luu.and.resolveTo('moi1');
    service.chot.and.resolveTo();
    service.bo.and.resolveTo();
    service.taiQuyLuat.and.resolveTo([{ so: '9d', nhom: 'Chia người', noiDung: 'Trạm linh động xếp theo thứ tự', nguon: '30/11' }]);

    await TestBed.configureTestingModule({
      imports: [TroLySapXeComponent],
      providers: [
        { provide: GhiNhanSapXeService, useValue: service },
        { provide: TroLyAiService, useValue: ai },
        { provide: AiKeySettingsService, useValue: { hasKey: () => coKhoa, getKey: () => (coKhoa ? 'k' : '') } },
        { provide: AuthService, useValue: { getCurrentUser: () => ({ fullName: 'NV 001' }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TroLySapXeComponent);
    comp = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('mở trợ lý thì tải quy luật và theo dõi ghi nhận', async () => {
    comp.toggle();
    await fixture.whenStable();
    expect(service.theoDoi).toHaveBeenCalledTimes(1);
    expect(comp.quyLuat().length).toBe(1);
  });

  it('gửi ý: nhận dạng, trích quy luật, lưu với tên người ghi', async () => {
    comp.toggle();
    await fixture.whenStable();
    comp.nhap = 'Phước Tân nên đi xe HCM (luật 9d)';
    comp.gui();
    expect(comp.choLuu()?.loai).toBe('de_xuat');
    expect(comp.tinNhan().at(-1)?.noiDung).toContain('Trạm linh động xếp theo thứ tự');

    comp.doiLoai('chot');
    await comp.luu();
    expect(service.luu).toHaveBeenCalledWith('Phước Tân nên đi xe HCM (luật 9d)', 'chot', 'NV 001', jasmine.anything());
    expect(comp.choLuu()).toBeNull();
  });

  it('chưa có khóa Gemini thì không gọi Gemini', async () => {
    comp.toggle();
    await fixture.whenStable();
    comp.nhap = 'Phước Tân nên đi xe HCM';
    comp.gui();
    expect(ai.phanTich).not.toHaveBeenCalled();
    expect(comp.coKhoa()).toBeFalse();
  });

  it('có khóa: Gemini trả lời, loại theo Gemini, gộp luật từ từ khoá', async () => {
    coKhoa = true;
    ai.phanTich.and.resolveTo({ loai: 'chot', quyLuatLienQuan: ['4'], ngayViDu: [], traLoi: 'Trùng quy luật 4.' });
    comp.toggle();
    await fixture.whenStable();
    comp.nhap = 'Ngày 3 xe dùng xe 29 chỗ (luật 9d)';
    comp.gui();
    expect(comp.dangNghi()).toBeTrue();
    await fixture.whenStable();

    expect(comp.dangNghi()).toBeFalse();
    expect(comp.tinNhan().at(-1)?.noiDung).toContain('Trùng quy luật 4.');
    expect(comp.choLuu()?.loai).toBe('chot');
    expect(comp.choLuu()?.nhan.quyLuatLienQuan).toEqual(['9d', '4']);
    expect(comp.choLuu()?.noiDung).toBe('Ngày 3 xe dùng xe 29 chỗ (luật 9d)');
  });

  it('có khóa nhưng Gemini lỗi: quay về nhận dạng từ khoá, vẫn cho lưu', async () => {
    coKhoa = true;
    ai.phanTich.and.rejectWith(new Error('503 quá tải'));
    comp.toggle();
    await fixture.whenStable();
    comp.nhap = 'Phước Tân nên đi xe HCM (luật 9d)';
    comp.gui();
    await fixture.whenStable();

    expect(comp.dangNghi()).toBeFalse();
    expect(comp.tinNhan().at(-1)?.noiDung).toContain('503 quá tải');
    expect(comp.tinNhan().at(-1)?.noiDung).toContain('Trạm linh động xếp theo thứ tự');
    expect(comp.choLuu()?.loai).toBe('de_xuat');
  });

  it('hỏi "quy luật hiện tại là gì": liệt kê luôn, không đòi lưu, không gọi Gemini dù có khóa', async () => {
    coKhoa = true;
    comp.toggle();
    await fixture.whenStable();
    comp.nhap = 'quy luật sắp xe hiện tại là gì';
    comp.gui();

    expect(ai.phanTich).not.toHaveBeenCalled();
    expect(comp.choLuu()).toBeNull();
    const tra = comp.tinNhan().at(-1)!.noiDung;
    expect(tra).toContain('■ CHIA NGƯỜI');
    expect(tra).toContain('• Luật 9d: Trạm linh động xếp theo thứ tự');
  });

  it('Gemini trả loại hỏi: hiện câu trả lời, không đòi lưu', async () => {
    coKhoa = true;
    ai.phanTich.and.resolveTo({ loai: 'hoi', quyLuatLienQuan: [], ngayViDu: [], traLoi: 'Xe 29 chỗ chỉ lấy khi thiếu xe 16 chỗ.' });
    comp.toggle();
    await fixture.whenStable();
    comp.nhap = 'Khi nào dùng xe 29 chỗ?';
    comp.gui();
    await fixture.whenStable();

    expect(comp.tinNhan().at(-1)?.noiDung).toBe('Xe 29 chỗ chỉ lấy khi thiếu xe 16 chỗ.');
    expect(comp.choLuu()).toBeNull();
  });

  it('chốt phải bấm hai lần', async () => {
    const g = { ...taoGhiNhan('luật mới nên thế', 'de_xuat', 'NV 001', '2026-12-09T00:00:00Z'), id: 'x1' };
    comp.toggle();
    stream.next([g]);
    expect(comp.soChoQuyet()).toBe(1);

    await comp.chot(g);
    expect(service.chot).not.toHaveBeenCalled();
    expect(comp.xacNhanChot()).toBe('x1');
    await comp.chot(g);
    expect(service.chot).toHaveBeenCalledWith(g, 'NV 001');
  });

  it('hiện badge số ghi nhận chờ quyết khi đóng', () => {
    comp.toggle();
    stream.next([{ ...taoGhiNhan('a', 'y_tuong', 'x', '2026-12-09T00:00:00Z'), id: 'a' }]);
    comp.toggle();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.badge')?.textContent.trim()).toBe('1');
  });
});
