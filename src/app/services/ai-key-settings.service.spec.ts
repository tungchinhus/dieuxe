import { TestBed } from '@angular/core/testing';
import { AiKeySettingsService } from './ai-key-settings.service';
import { AuthService } from './auth.service';

describe('AiKeySettingsService', () => {
  let email = 'a@example.com';
  let roles: string[] = [];
  let service: AiKeySettingsService;

  beforeEach(() => {
    Object.keys(localStorage)
      .filter(k => k.startsWith('dieuxe.ai.geminiKey.'))
      .forEach(k => localStorage.removeItem(k));
    email = 'a@example.com';
    roles = [];
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { getCurrentUser: () => ({ email, id: 'u1', roles }) } }],
    });
    service = TestBed.inject(AiKeySettingsService);
  });

  it('chưa nhập thì không có khóa', () => {
    expect(service.hasKey()).toBeFalse();
    expect(service.getKey()).toBe('');
  });

  it('lưu, đọc và xoá khóa; bỏ khoảng trắng và dấu nháy', () => {
    expect(service.setKey('  "khoa-thu-nghiem-123456"  ')).toBeTrue();
    expect(service.getKey()).toBe('khoa-thu-nghiem-123456');
    service.clearKey();
    expect(service.hasKey()).toBeFalse();
  });

  it('khóa để trống thì không lưu', () => {
    expect(service.setKey('   ')).toBeFalse();
    expect(service.hasKey()).toBeFalse();
  });

  it('mỗi tài khoản một khóa riêng', () => {
    service.setKey('khoa-cua-a-0000000000');
    email = 'b@example.com';
    expect(service.hasKey()).toBeFalse();
    service.setKey('khoa-cua-b-1111111111');
    email = 'A@Example.com';
    expect(service.getKey()).toBe('khoa-cua-a-0000000000');
  });

  it('che khóa khi hiển thị', () => {
    expect(AiKeySettingsService.mask('abcd1234567890wxyz')).toBe('abcd••••wxyz');
    expect(AiKeySettingsService.mask('ngan')).toBe('••••••');
  });

  describe('khóa mặc định cho admin', () => {
    beforeEach(() => {
      (service as any).macDinh = 'khoa-mac-dinh-0000000000';
    });

    it('người thường không dùng khóa mặc định', () => {
      roles = ['user'];
      expect(service.hasKey()).toBeFalse();
      expect(service.nguon()).toBe('khong');
    });

    it('admin và super admin dùng khóa mặc định khi chưa có khóa riêng', () => {
      roles = ['admin'];
      expect(service.getKey()).toBe('khoa-mac-dinh-0000000000');
      expect(service.nguon()).toBe('mac-dinh');
      roles = ['super_admin'];
      expect(service.hasKey()).toBeTrue();
    });

    it('khóa riêng được ưu tiên; xoá khóa riêng thì quay về mặc định', () => {
      roles = ['admin'];
      service.setKey('khoa-rieng-1111111111');
      expect(service.getKey()).toBe('khoa-rieng-1111111111');
      expect(service.nguon()).toBe('ca-nhan');
      service.clearKey();
      expect(service.getKey()).toBe('khoa-mac-dinh-0000000000');
    });

    it('chỉ nhận file đúng dạng JSON có geminiApiKey', () => {
      expect(AiKeySettingsService.docKhoaMacDinh('{"geminiApiKey":" abc "}')).toBe('abc');
      expect(AiKeySettingsService.docKhoaMacDinh('<!doctype html><html></html>')).toBe('');
      expect(AiKeySettingsService.docKhoaMacDinh('{"khac":1}')).toBe('');
    });
  });
});
