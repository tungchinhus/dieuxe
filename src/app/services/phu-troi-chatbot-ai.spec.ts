import { docPhanTichAi, gopNhanDang, taoPromptNguoiDung } from './phu-troi-chatbot-ai';

describe('Trợ lý sắp xe: phần Gemini', () => {
  const ql = [{ so: '9d', nhom: 'Chia người', noiDung: 'Trạm linh động lấp ghế trống', nguon: '30/11' }];

  it('prompt có danh sách quy luật và ý người dùng', () => {
    const p = taoPromptNguoiDung('  Phước Tân đi xe HCM  ', ql);
    expect(p).toContain('9d. [Chia người] Trạm linh động lấp ghế trống');
    expect(p.endsWith('Phước Tân đi xe HCM')).toBeTrue();
  });

  it('đọc JSON thuần và JSON bọc trong khối mã', () => {
    const json = '{"loai":"de_xuat","quyLuatLienQuan":["9d"],"ngayViDu":["01/12"],"traLoi":"Trùng luật 9d."}';
    expect(docPhanTichAi(json)?.loai).toBe('de_xuat');
    const boc = docPhanTichAi('```json\n' + json + '\n```');
    expect(boc?.quyLuatLienQuan).toEqual(['9d']);
    expect(boc?.ngayViDu).toEqual(['01/12']);
  });

  it('bỏ giá trị sai dạng, từ chối kết quả không dùng được', () => {
    const r = docPhanTichAi('{"loai":"y_tuong","quyLuatLienQuan":["9d","abc",5],"ngayViDu":["1/12","01/12"],"traLoi":"ok"}');
    expect(r?.quyLuatLienQuan).toEqual(['9d']);
    expect(r?.ngayViDu).toEqual(['01/12']);

    expect(docPhanTichAi('không phải JSON')).toBeNull();
    expect(docPhanTichAi('{"loai":"khac","traLoi":"x"}')).toBeNull();
    expect(docPhanTichAi('{"loai":"chot","traLoi":"  "}')).toBeNull();
    expect(docPhanTichAi('{"loai":"chot"')).toBeNull();
  });

  it('gộp: loại theo Gemini, quy luật và ngày là hợp của hai bên', () => {
    const ai = docPhanTichAi('{"loai":"chot","quyLuatLienQuan":["4"],"ngayViDu":["01/12"],"traLoi":"ok"}')!;
    expect(gopNhanDang({ loai: 'y_tuong', quyLuatLienQuan: ['9d'], ngayViDu: ['01/12', '30/11'] }, ai)).toEqual({
      loai: 'chot',
      quyLuatLienQuan: ['9d', '4'],
      ngayViDu: ['01/12', '30/11'],
    });
  });
});

describe('Trợ lý sắp xe: loại "hoi" của Gemini', () => {
  it('nhận loại hoi và giữ câu trả lời dài', () => {
    const dai = 'Luật 4: ' + 'a'.repeat(2000);
    const r = docPhanTichAi(JSON.stringify({ loai: 'hoi', quyLuatLienQuan: [], ngayViDu: [], traLoi: dai }));
    expect(r?.loai).toBe('hoi');
    expect(r?.traLoi.length).toBe(dai.length);
  });

  it('gộp: loại hoi thì giữ loại của từ khoá', () => {
    const ai = docPhanTichAi('{"loai":"hoi","quyLuatLienQuan":["4"],"traLoi":"ok"}')!;
    expect(gopNhanDang({ loai: 'de_xuat', quyLuatLienQuan: [], ngayViDu: [] }, ai).loai).toBe('de_xuat');
  });
});
