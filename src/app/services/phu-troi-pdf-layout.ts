import type { OvertimeSheetBlock, OvertimeSheetRow } from './phu-troi-excel-layout';

const COLUMNS = [
  { title: 'STT', width: 6 },
  { title: 'Họ và tên', width: 26 },
  { title: 'Trạm xe', width: 37 },
  { title: 'Điện thoại', width: 15 },
  { title: 'Từ...', width: 8 },
  { title: 'Đến...', width: 8 },
];
const CELL = 'border:1px solid #000;padding:2px 4px 4px;line-height:1.25;vertical-align:bottom';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const cell = (content: string | number, align = 'left', extra = '') =>
  `<td ${extra} style="${CELL};text-align:${align}">${escapeHtml(String(content))}</td>`;

/** Các dòng nhân viên; ô trạm gộp cho những người đứng liền nhau cùng trạm. */
function bodyRows(rows: OvertimeSheetRow[], firstNumber: number): string {
  const stationKey = (i: number) => rows[i].tramXe.trim().toLowerCase();
  return rows
    .map((person, i) => {
      let station = '';
      if (i === 0 || stationKey(i - 1) !== stationKey(i)) {
        let span = 1;
        while (i + span < rows.length && stationKey(i + span) === stationKey(i)) span++;
        station = cell(person.tramXe, 'center', `rowspan="${span}"`);
      }
      return (
        '<tr>' +
        cell(firstNumber + i, 'right') +
        cell(person.hoTen) +
        station +
        cell(person.dienThoai) +
        cell(person.tu) +
        cell(person.den) +
        '</tr>'
      );
    })
    .join('');
}

/**
 * HTML một trang PDF của phiếu phụ trội, cùng bố cục với file Excel: tiêu đề và ngày chỉ ở trang đầu, mỗi trang có
 * hàng tên cột, dòng tuyến ở trên, bảng kẻ khung và ô trạm gộp.
 * @param pageRows phần danh sách của khối nằm trên trang này; firstNumber là STT của người đầu trang.
 * @param dateText ngày ghi dưới tiêu đề; null cho các trang sau (không in tiêu đề và ngày).
 */
export function buildOvertimePageHtml(
  dateText: string | null,
  block: OvertimeSheetBlock,
  pageRows: OvertimeSheetRow[] = block.rows,
  firstNumber = 1,
  titleText = 'PHIẾU BÁO LÀM THÊM GIỜ'
): string {
  const head = COLUMNS.map(
    (column, i) =>
      `<th style="${CELL};width:${column.width}%;text-align:${i === 2 ? 'center' : 'left'};font-weight:bold">${column.title}</th>`
  ).join('');

  const title =
    dateText === null
      ? ''
      : `<div style="font-weight:bold;font-size:17px;margin-bottom:4px">${escapeHtml(titleText)}</div>
    <div style="font-weight:bold;margin-bottom:4px">${escapeHtml(dateText)}</div>`;

  return `<div style="font-family:'Times New Roman',Times,serif;font-size:14px;color:#000;background:#fff;padding:12mm 9mm">
    ${title}
    <table style="width:100%;border-collapse:collapse;table-layout:fixed">
      <thead><tr>${head}</tr></thead>
      <tbody>
        <tr><td colspan="${COLUMNS.length}" style="${CELL};text-align:center;font-weight:bold">${escapeHtml(block.header)}</td></tr>
        ${bodyRows(pageRows, firstNumber)}
      </tbody>
    </table>
  </div>`;
}
