import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { GhiNhanSapXeService } from '../../services/ghi-nhan-sap-xe.service';
import { GhiNhanSapXe, taoGhiNhan } from '../../services/phu-troi-chatbot';
import { TroLySapXeComponent } from './tro-ly-sap-xe.component';

describe('TroLySapXeComponent', () => {
  let fixture: ComponentFixture<TroLySapXeComponent>;
  let comp: TroLySapXeComponent;
  let stream: Subject<GhiNhanSapXe[]>;
  let service: jasmine.SpyObj<GhiNhanSapXeService>;

  beforeEach(async () => {
    stream = new Subject<GhiNhanSapXe[]>();
    service = jasmine.createSpyObj<GhiNhanSapXeService>('GhiNhanSapXeService', ['theoDoi', 'luu', 'chot', 'bo', 'taiQuyLuat']);
    service.theoDoi.and.returnValue(stream.asObservable());
    service.luu.and.resolveTo('moi1');
    service.chot.and.resolveTo();
    service.bo.and.resolveTo();
    service.taiQuyLuat.and.resolveTo([{ so: '9d', nhom: 'Chia người', noiDung: 'Trạm linh động xếp theo thứ tự', nguon: '30/11' }]);

    await TestBed.configureTestingModule({
      imports: [TroLySapXeComponent],
      providers: [
        { provide: GhiNhanSapXeService, useValue: service },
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
