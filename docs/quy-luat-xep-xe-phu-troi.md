# Quy luật xếp xe phụ trội

Tài liệu cộng dồn: mỗi ngày có phiếu đúng mới thì đối chiếu, cập nhật quy luật và thêm một mục vào [Nhật ký theo ngày](#nhật-ký-theo-ngày). Không ghi tên hay số điện thoại nhân viên vào đây.

## 1. Quy luật đang áp dụng

### Chọn xe

| # | Quy luật | Nguồn |
|---|---|---|
| 1 | Người tự túc, ca qua đêm không lên xe đưa đón. | các phiếu cũ |
| 2 | Tổng số người vừa một xe 16 chỗ (15 khách) thì gom một chuyến, kể cả khác hướng. | xác nhận 30/11 |
| 3 | Dùng ít xe nhất. Dư tối đa 6 người thì đi taxi, từ 7 người thì thêm xe. | xác nhận 30/11 |
| 4 | Xe 29 chỗ (28 khách) được lấy khi nhờ nó bớt được xe. | 01/12 |
| 5 | Xe 45 chỗ không tự lấy làm xe dự bị. | 01/12 |
| 6 | HCM01 ưu tiên xe 60F01800, BH01 ưu tiên xe 60B06121. Xe 29 chỗ ưu tiên 51B 32914. Tài xế lấy theo danh mục xe. | 30/11, 01/12 |

### Chia người

| # | Quy luật | Nguồn |
|---|---|---|
| 7 | Ngày 2 xe: một xe đi HCM, một xe đi Biên Hòa. | 30/11 |
| 8 | Trạm dùng chung (Phước Tân, Bến Gỗ, Long Bình Tân, Vũng Tàu) lấp ghế còn trống, nên trạm này có thể đi xe HCM. | 30/11, 01/12 |
| 9 | Đông người thì chia theo cụm trạm: HCM, Cổng 11 → Đại Lộ, An Bình → Vincom, Hãng dầu → Bưu điện Tỉnh. Hai cụm ít người đi chung một xe. | các phiếu cũ, 01/12 |
| 10 | Không đủ chỗ: chuyển người ở trạm dùng chung sang xe còn chỗ trước, cuối cùng người ở trạm gần công ty nhất đi taxi. | xác nhận 30/11 |

### Trình bày

| # | Quy luật | Nguồn |
|---|---|---|
| 11 | Đón theo thứ tự trạm dọc đường; cùng trạm thì theo họ tên. | 30/11, 01/12 |
| 12 | Trạm viết đầy đủ hay viết tắt là một (Bệnh viện = BV, Giáo xứ = GX, Chung cư = CC…). | 01/12 |
| 13 | Excel và PDF: tiêu đề và ngày chỉ ghi một lần ở đầu; mỗi xe một trang in, có hàng tên cột và dòng tuyến. | yêu cầu 01/12 |

## 2. Chưa có đủ dữ liệu

Cần phiếu thực tế để xác nhận hoặc sửa:

- Khi có người đi cả hai hướng, một xe 29 chỗ không thay cho hai xe 16 chỗ.
- Khi số xe bằng nhau (ví dụ 36 người), chọn hai xe 16 chỗ và taxi thay vì đổi sang xe 29 chỗ.
- Khi nào dùng xe 45 chỗ.
- Xe quen cho HCM02, HCM03, BH02 trở đi.

## 3. Nhật ký theo ngày

### 30/11/2026: 24 người, 2 xe

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM01, 16 chỗ, 60F01800 | 14 | Phước Tân 4, Long Bình Tân 1, Vũng Tàu 3, Thủ Đức 4, RMK 1, Gò Vấp 1 |
| BH01, 16 chỗ, 60B06121 | 10 | BV Đồng Nai 2, Hoa Sen 1, BV 7B 1, Tâm Hồng Phước 1, Đại Lộ 2, TH An Bình 1, Tân Mai 1, Huỳnh Văn Lũy 1 |

Bài học: chia theo hướng, không cân tải giữa hai xe.

### 01/12/2026: 58 người đi xe, 3 xe

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM01, 16 chỗ, 60F01800 | 15 | Bến Gỗ 1, Vũng Tàu 3, Thủ Đức 4, RMK 2, Hàng Xanh 1, Đinh Tiên Hoàng 1, Bà Chiểu 1, Gò Vấp 2 |
| BH01, 16 chỗ, 60B06121 | 15 | Cổng 11 1, Tam Hiệp 3, BV Đồng Nai 3, Hoa Sen 2, BV 7B 3, Tâm Hồng Phước 1, Đại Lộ 2 |
| BH02, 29 chỗ, 51B 32914 | 28 | Phước Tân 7, Long Bình Tân 2, Ngã 3 An Bình 2, TH An Bình 5, Bình Đa 1, Trần Quốc Toản 1, Long Quang Tự 3, Tân Mai 1, CC Thanh Bình 1, Huỳnh Văn Lũy 5 |

Lỗi đã sửa trong ngày:

- Web xuất bốn xe 16 chỗ vì không xét xe 29 chỗ.
- "Bệnh viện 7B" bị coi là trạm lạ.
- Sau lần sửa đầu, web gộp 43 người Biên Hòa lên xe 45 chỗ; đã loại xe 45 chỗ khỏi xe dự bị.

Người dùng xác nhận bản xuất đã đúng.

## 4. Thêm một ngày mới

1. Đọc phiếu đúng: `python scripts/phu-troi-pdf-parse.py <phiếu.pdf> <kết-quả.json>`.
2. So với file web xuất cùng ngày: số xe, loại xe, người trên từng xe, thứ tự đón.
3. Sửa cấu hình trong `src/app/services/phu-troi-station-zones.ts` hoặc `phu-troi-default-assignment.ts`; chỉ sửa logic trong `phu-troi-vehicle-packing.service.ts` khi cấu hình không diễn đạt được.
4. Thêm một test chỉ ghi trạm và số người của ngày đó vào `phu-troi-vehicle-packing.service.spec.ts`, để các ngày sau không làm hỏng ngày cũ.
5. Chạy `npx ng test --watch=false --browsers=ChromeHeadless --include="src/app/services/phu-troi*.spec.ts"`.
6. Cập nhật tài liệu này.

Khi thử bằng danh mục xe giả lập, đưa đủ mọi loại xe vào, kể cả xe 45 chỗ.
