# Quy luật xếp xe thứ 7, chủ nhật

Tách riêng với [quy luật phụ trội](quy-luat-xep-xe-phu-troi.md): giờ làm, tuyến và số xe đều khác. Không ghi tên hay số điện thoại nhân viên vào đây.

## 1. Đang áp dụng

| # | Quy luật | Nguồn |
|---|---|---|
| 1 | Giờ làm hành chánh 7:30–15:45. | phiếu đăng ký 26–27/12/2026 |
| 2 | Bảy tuyến: HCM01–HCM03, BH01–BH04, đón từ trạm xa về công ty. Phước Tân chỉ có ở BH01, BH02; Cát Lái chỉ ở HCM03; Hàng Xanh không có ở HCM03. | "Lịch trình xe đưa rước", mục Hành chánh thứ 7, chủ nhật |
| 3 | Người tự túc không lên xe, liệt kê cuối danh sách. | phiếu đăng ký |

Cách đọc file:

- Ngày của sheet lấy theo ngày ghi ở tiêu đề; không có ngày đúng thì theo tên sheet và cảnh báo. Một dòng ghi cả hai ngày mà tên sheet không nói rõ thì chưa lấy và cảnh báo.
- Phiếu ghi ngày của tuần khác không được lấy.
- Cùng tên, cùng trạm ở sheet hoặc file khác tính một lần; cùng tên khác trạm tính hai người. Cả hai đều có báo trên màn hình.
- Thiếu giờ vào thì tạm lấy 7:30 và cảnh báo nếu giờ về khác 15:45.

## 2. Giả định, chờ phiếu xếp tay để xác nhận

- Mỗi tuyến một xe, xe nhỏ nhất vừa số người (16, 29 rồi 45 chỗ).
- Trạm nằm trên nhiều tuyến đi nguyên trạm trên một tuyến, chọn sao cho tổng chi phí thuê xe thấp nhất (dùng mức so sánh của phụ trội), ngang nhau thì các xe đều người nhất.
- Không tự gộp hai tuyến ít người vào một xe; người điều xe chuyển tay trên màn hình.
- Người đi ca (14h–22h, 22h–6h…) có đăng ký trạm xe chỉ được liệt kê, chưa xếp xe.
- Một danh sách dùng cho cả lượt đón và lượt về, trạm ghi theo thứ tự đón buổi sáng.

## 3. Nhật ký theo ngày

### 26–27/12/2026 (chỉ có danh sách đăng ký, chưa có phiếu xếp tay)

| Ngày | Đăng ký | Đi xe giờ hành chánh | Tự túc | Đi ca có trạm xe | Chuyến |
|---|---|---|---|---|---|
| Thứ 7 26/12 | 183 | 112 | 69 | 2 | 7 (5 xe 16 chỗ, 2 xe 29 chỗ) |
| Chủ nhật 27/12 | 172 | 107 | 65 | 0 | 7 (5 xe 16 chỗ, 2 xe 29 chỗ) |
