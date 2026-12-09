import {
  apDungGhiNhan,
  boGhiNhan,
  chotGhiNhan,
  docQuyLuatTuMarkdown,
  ghiNhanSangMarkdown,
  nhanDangY,
  phanHoiBot,
  taoGhiNhan,
  trinhBayQuyLuat,
  yDinhHoiQuyLuat,
} from './phu-troi-chatbot';

describe('Trợ lý sắp xe phụ trội (phu-troi-chatbot)', () => {
  const LUC = '2026-12-09T08:00:00.000Z';

  describe('nhanDangY', () => {
    it('ý chung chung là ý tưởng', () => {
      expect(nhanDangY('Hôm nay mưa to, xe HCM đi chậm').loai).toBe('y_tuong');
    });

    it('câu có "nên", "luôn", "ưu tiên" là đề xuất quy luật', () => {
      expect(nhanDangY('Phước Tân nên đi xe HCM khi còn chỗ').loai).toBe('de_xuat');
      expect(nhanDangY('Xe 29 chỗ luôn về cụm C').loai).toBe('de_xuat');
      expect(nhanDangY('Ưu tiên xe quen cho HCM02').loai).toBe('de_xuat');
    });

    it('câu có "chốt" là chốt quy luật', () => {
      expect(nhanDangY('Chốt: từ nay Bến Gỗ đi xe C').loai).toBe('chot');
    });

    it('lấy số quy luật và ngày phiếu', () => {
      const n = nhanDangY('Sửa quy luật 9d và luật số 4, xem phiếu 8/12 và 01.12.2026');
      expect(n.quyLuatLienQuan).toEqual(['9d', '4']);
      expect(n.ngayViDu).toEqual(['08/12', '01/12']);
    });

    it('không coi số xe hay giờ là ngày', () => {
      expect(nhanDangY('xe 16 chỗ chở 15 người lúc 19:00').ngayViDu).toEqual([]);
      expect(nhanDangY('ngày 40/13').ngayViDu).toEqual([]);
    });

    it('lấy ngày ở cuối câu', () => {
      expect(nhanDangY('như phiếu 01/12.').ngayViDu).toEqual(['01/12']);
      expect(nhanDangY('phiếu 1/12/2026.').ngayViDu).toEqual(['01/12']);
    });
  });

  describe('vòng đời ghi nhận', () => {
    const g = taoGhiNhan('  Xe 29 chỗ luôn về cụm C (quy luật 9b) ', 'de_xuat', 'Người sắp xe', LUC);

    it('tạo ở trạng thái chờ quyết, có lịch sử', () => {
      expect(g.trangThai).toBe('moi');
      expect(g.noiDung).toBe('Xe 29 chỗ luôn về cụm C (quy luật 9b)');
      expect(g.quyLuatLienQuan).toEqual(['9b']);
      expect(g.lichSu.length).toBe(1);
    });

    it('không tạo ghi nhận trống', () => {
      expect(() => taoGhiNhan('   ', 'y_tuong', 'a', LUC)).toThrow();
    });

    it('chốt rồi áp dụng; không chốt hai lần, không bỏ sau khi áp dụng', () => {
      const chot = chotGhiNhan(g, 'Người sắp xe', LUC, 'đúng như phiếu 01/12');
      expect(chot.trangThai).toBe('da_chot');
      expect(chot.chotLuc).toBe(LUC);
      expect(chot.lichSu.map(l => l.hanhDong)).toEqual(['tao', 'chot']);
      expect(() => chotGhiNhan(chot, 'a', LUC)).toThrow();

      const apDung = apDungGhiNhan(chot, 'lich-doi-chieu', LUC);
      expect(apDung.trangThai).toBe('da_ap_dung');
      expect(() => boGhiNhan(apDung, 'a', LUC)).toThrow();
    });

    it('chỉ áp dụng ghi nhận đã chốt', () => {
      expect(() => apDungGhiNhan(g, 'a', LUC)).toThrow();
    });

    it('bỏ được ghi nhận chờ quyết hoặc đã chốt', () => {
      expect(boGhiNhan(g, 'a', LUC).trangThai).toBe('bo');
      expect(boGhiNhan(chotGhiNhan(g, 'a', LUC), 'a', LUC).trangThai).toBe('bo');
    });
  });

  describe('quy luật hiện hành từ docs', () => {
    const md = [
      '# Quy luật',
      '## 1. Quy luật đang áp dụng',
      '### Chọn xe',
      '| # | Quy luật | Nguồn |',
      '|---|---|---|',
      '| 1 | Người tự túc không lên xe. | các phiếu cũ |',
      '| 9d\' | Ngày 4 xe 16 chỗ. | 08/12 |',
      '### Chia người',
      '| 10 | Không đủ chỗ thì taxi. | 30/11 |',
      '## 2. Chưa có đủ dữ liệu',
      '| 99 | không lấy | x |',
    ].join('\n');

    it('đọc đúng số, nhóm, nội dung; dừng ở mục 2', () => {
      const ql = docQuyLuatTuMarkdown(md);
      expect(ql.map(q => q.so)).toEqual(['1', "9d'", '10']);
      expect(ql[2].nhom).toBe('Chia người');
      expect(ql[0].noiDung).toBe('Người tự túc không lên xe.');
    });

    it('trợ lý trích quy luật được nhắc tới', () => {
      const ql = docQuyLuatTuMarkdown(md);
      const tl = phanHoiBot(nhanDangY('luật 10 nên đổi'), ql);
      expect(tl).toContain('Đề xuất quy luật');
      expect(tl).toContain('Không đủ chỗ thì taxi.');
      expect(phanHoiBot(nhanDangY('luật 42 nên đổi'), ql)).toContain('Chưa có quy luật số 42');
    });
  });

  it('xuất Markdown: đã chốt lên đầu', () => {
    const a = { ...taoGhiNhan('ý A', 'y_tuong', 'x', LUC), id: 'a1' };
    const b = { ...chotGhiNhan(taoGhiNhan('luật B nên thế', 'de_xuat', 'x', LUC), 'x', LUC), id: 'b1' };
    const md = ghiNhanSangMarkdown([a, b], LUC);
    expect(md.indexOf('b1')).toBeLessThan(md.indexOf('a1'));
    expect(md).toContain('Đã chốt, chờ áp dụng vào code (1)');
  });
});

describe('Hỏi về quy luật (yDinhHoiQuyLuat, trinhBayQuyLuat)', () => {
  const QL = [
    { so: '4', nhom: 'Chọn xe', noiDung: 'Chọn đội xe rẻ nhất.', nguon: '08/12' },
    { so: '9d', nhom: 'Chia người', noiDung: 'Trạm linh động xếp theo thứ tự.', nguon: '30/11' },
    { so: '11', nhom: 'Trình bày', noiDung: 'Đón theo thứ tự trạm.', nguon: '30/11' },
  ];

  it('hỏi chung về quy luật hiện tại thì xem tất cả', () => {
    expect(yDinhHoiQuyLuat('quy luật sắp xe hiện tại là gì')).toEqual({ kieu: 'tat-ca' });
    expect(yDinhHoiQuyLuat('Liệt kê các quy luật đang áp dụng')).toEqual({ kieu: 'tat-ca' });
    expect(yDinhHoiQuyLuat('cho tôi xem luật xếp xe')).toEqual({ kieu: 'tat-ca' });
  });

  it('hỏi một luật cụ thể', () => {
    expect(yDinhHoiQuyLuat('luật 9d là gì?')).toEqual({ kieu: 'cu-the', so: ['9d'] });
    expect(yDinhHoiQuyLuat('giải thích giúp luật 4 và luật 11')).toEqual({ kieu: 'cu-the', so: ['4', '11'] });
  });

  it('đề xuất hay chốt thì không phải câu hỏi, dù có nhắc số luật', () => {
    expect(yDinhHoiQuyLuat('Phước Tân nên đi xe HCM (luật 9d)')).toBeNull();
    expect(yDinhHoiQuyLuat('Chốt: quy luật hiện tại giữ nguyên từ nay')).toBeNull();
    expect(yDinhHoiQuyLuat('ngày 3 xe thì xe 29 chỗ về cụm C')).toBeNull();
  });

  it('liệt kê theo nhóm, mỗi luật một dòng, có chú giải', () => {
    const t = trinhBayQuyLuat(QL, { kieu: 'tat-ca' });
    expect(t).toContain('(3 luật)');
    expect(t).toContain('■ CHỌN XE — dùng xe nào, bao nhiêu xe');
    expect(t).toContain('• Luật 9d: Trạm linh động xếp theo thứ tự.');
    expect(t.indexOf('■ CHỌN XE')).toBeLessThan(t.indexOf('■ CHIA NGƯỜI'));
    expect(t).toContain('Chú giải:');
    expect(t).toContain('Cụm B = Cổng 11');
  });

  it('một luật: nêu nhóm và nguồn; luật không có thì báo rõ', () => {
    const t = trinhBayQuyLuat(QL, { kieu: 'cu-the', so: ['9d', '99'] });
    expect(t).toContain('Luật 9d (Chia người): Trạm linh động xếp theo thứ tự.');
    expect(t).toContain('Nguồn: 30/11');
    expect(t).toContain('Không có luật số 99');
  });

  it('chưa tải được danh sách thì nói rõ', () => {
    expect(trinhBayQuyLuat([], { kieu: 'tat-ca' })).toContain('chưa tải được');
  });
});
