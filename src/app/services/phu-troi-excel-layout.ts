import * as XLSX from 'xlsx';

export interface OvertimeSheetRow {
  hoTen: string;
  tramXe: string;
  dienThoai: string;
  tu: string;
  den: string;
}

/** Một khối trên phiếu: dòng tuyến - tài xế - xe và danh sách người đi xe đó. */
export interface OvertimeSheetBlock {
  header: string;
  rows: OvertimeSheetRow[];
}

const COLUMNS = [
  { title: 'STT', width: 6 },
  { title: 'Họ và tên', width: 28 },
  { title: 'Trạm xe', width: 42 },
  { title: 'Điện thoại', width: 15 },
  { title: 'Từ...', width: 9 },
  { title: 'Đến...', width: 9 },
];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Chỉ số kiểu ô, khớp thứ tự trong cellXfs của STYLES_XML. */
const STYLE = { title: 1, date: 2, head: 3, headCenter: 4, route: 5, number: 6, text: 7, station: 8 };

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';

const font = (size: number, bold = false) => `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><name val="Times New Roman"/></font>`;
const xf = (fontId: number, borderId: number, alignment = '') =>
  `<xf numFmtId="0" fontId="${fontId}" fillId="0" borderId="${borderId}" xfId="0" applyFont="1" applyBorder="1"` +
  (alignment ? ` applyAlignment="1"><alignment ${alignment}/></xf>` : '/>');

const STYLES_XML =
  `${XML_HEAD}<styleSheet xmlns="${MAIN_NS}">` +
  `<fonts count="3">${font(12)}${font(12, true)}${font(14, true)}</fonts>` +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
  '<border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="9">' +
  xf(0, 0) +
  xf(2, 0) +
  xf(1, 0) +
  xf(1, 1, 'horizontal="left" vertical="center"') +
  xf(1, 1, 'horizontal="center" vertical="center"') +
  xf(1, 1, 'horizontal="center" vertical="center" shrinkToFit="1"') +
  xf(0, 1, 'horizontal="right" vertical="bottom"') +
  xf(0, 1, 'horizontal="left" vertical="bottom"') +
  xf(0, 1, 'horizontal="center" vertical="bottom"') +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';

function escapeXml(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSheetXml(dateText: string, blocks: OvertimeSheetBlock[], title: string): string {
  const rows: string[] = [];
  const merges: string[] = [];
  const pageBreaks: number[] = [];

  // Chuỗi ghi trực tiếp vào ô (giữ số 0 đầu của số điện thoại); số chỉ dùng cho STT.
  const addRow = (values: (string | number)[], styles: number[]) => {
    const r = rows.length + 1;
    const cells = styles.map((style, i) => {
      const ref = `${LETTERS[i]}${r}`;
      const value = values[i];
      if (typeof value === 'number') return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
      if (!value) return `<c r="${ref}" s="${style}"/>`;
      return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    });
    rows.push(`<row r="${r}">${cells.join('')}</row>`);
    return r;
  };
  /** Một dòng gộp hết các cột. */
  const addWideRow = (text: string, style: number) => {
    const r = addRow([text], COLUMNS.map(() => style));
    merges.push(`A${r}:F${r}`);
  };

  // Tiêu đề và ngày chỉ ghi một lần ở đầu phiếu; mỗi khối xe lặp lại hàng tên cột.
  addWideRow(title, STYLE.title);
  addWideRow(dateText, STYLE.date);

  blocks.forEach((block, index) => {
    addRow(
      COLUMNS.map(column => column.title),
      COLUMNS.map((_, i) => (i === 2 ? STYLE.headCenter : STYLE.head))
    );
    addWideRow(block.header, STYLE.route);

    const firstDataRow = rows.length + 1;
    block.rows.forEach((person, i) => {
      addRow(
        [i + 1, person.hoTen, person.tramXe, person.dienThoai, person.tu, person.den],
        [STYLE.number, STYLE.text, STYLE.station, STYLE.text, STYLE.text, STYLE.text]
      );
    });

    // Gộp ô trạm của những người đứng liền nhau cùng trạm (Excel chỉ hiện giá trị ô đầu).
    const stationKey = (i: number) => block.rows[i].tramXe.trim().toLowerCase();
    let start = 0;
    for (let i = 1; i <= block.rows.length; i++) {
      if (i < block.rows.length && stationKey(i) === stationKey(start)) continue;
      if (i - start > 1) merges.push(`C${firstDataRow + start}:C${firstDataRow + i - 1}`);
      start = i;
    }

    // Dòng trống ngăn cách, rồi ngắt trang để mỗi xe in trên một trang.
    if (index < blocks.length - 1) pageBreaks.push(addRow([], []));
  });

  const cols = COLUMNS.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1"/>`).join('');
  const mergeXml = merges.length
    ? `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`
    : '';
  const breakXml = pageBreaks.length
    ? `<rowBreaks count="${pageBreaks.length}" manualBreakCount="${pageBreaks.length}">` +
      pageBreaks.map(id => `<brk id="${id}" max="16383" man="1"/>`).join('') +
      '</rowBreaks>'
    : '';

  return (
    `${XML_HEAD}<worksheet xmlns="${MAIN_NS}">` +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<sheetFormatPr defaultRowHeight="15.75"/>' +
    `<cols>${cols}</cols>` +
    `<sheetData>${rows.join('')}</sheetData>` +
    mergeXml +
    '<printOptions horizontalCentered="1"/>' +
    '<pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.2" footer="0.2"/>' +
    '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' +
    breakXml +
    '</worksheet>'
  );
}

/**
 * Tạo file .xlsx của phiếu phụ trội, trình bày giống mẫu PDF: tiêu đề và ngày một lần ở đầu, mỗi xe một trang in gồm
 * hàng tên cột, dòng tuyến ở trên, bảng kẻ khung và ô trạm gộp cho người cùng trạm.
 * Tự ghi XML vì bản thư viện xlsx đang dùng không ghi được định dạng ô; chỉ mượn phần đóng gói zip của nó.
 */
export function buildOvertimeXlsx(
  sheetName: string,
  dateText: string,
  blocks: OvertimeSheetBlock[],
  title = 'PHIẾU BÁO LÀM THÊM GIỜ'
): Uint8Array {
  const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const files: Record<string, string> = {
    '[Content_Types].xml':
      `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      `<Override PartName="/xl/workbook.xml" ContentType="${contentType}.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${contentType}.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="${contentType}.styles+xml"/>` +
      '</Types>',
    '_rels/.rels':
      `${XML_HEAD}<Relationships xmlns="${PACKAGE_REL_NS}">` +
      `<Relationship Id="rId1" Type="${REL_NS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      `${XML_HEAD}<workbook xmlns="${MAIN_NS}" xmlns:r="${REL_NS}">` +
      `<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':
      `${XML_HEAD}<Relationships xmlns="${PACKAGE_REL_NS}">` +
      `<Relationship Id="rId1" Type="${REL_NS}/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="${REL_NS}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STYLES_XML,
    'xl/worksheets/sheet1.xml': buildSheetXml(dateText, blocks, title),
  };

  const { CFB } = XLSX as any;
  const zip = CFB.utils.cfb_new();
  const encoder = new TextEncoder();
  for (const [path, xml] of Object.entries(files)) CFB.utils.cfb_add(zip, path, encoder.encode(xml));
  return new Uint8Array(CFB.write(zip, { fileType: 'zip', type: 'array' }));
}
