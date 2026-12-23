# Quy luật xếp xe phụ trội

Tài liệu cộng dồn: mỗi ngày có phiếu đúng mới thì đối chiếu, cập nhật quy luật và thêm một mục vào [Nhật ký theo ngày](#nhật-ký-theo-ngày). Không ghi tên hay số điện thoại nhân viên vào đây.

## 1. Quy luật đang áp dụng

### Chọn xe

| # | Quy luật | Nguồn |
|---|---|---|
| 1 | Người tự túc, ca qua đêm (tên trạm hoặc giờ về ghi "qua đêm") không lên xe đưa đón. | các phiếu cũ |
| 2 | Tổng số người vừa một xe 16 chỗ (15 khách) thì gom một chuyến, nhưng chỉ khi cùng hướng hoặc các hướng gom được: hướng BV Đồng Nai – Đại Lộ (cụm B) không bao giờ chung xe với hướng HCM; hướng An Bình – Huỳnh Văn Lũy (C, D) gom được với một trong hai. Một xe chở nhiều hướng chỉ khi chở hết, không gom rồi cho người dư đi taxi. | xác nhận 30/11, sửa theo người xếp xe 07/12 |
| 3 | Dư người thì lên thêm xe nếu còn xe, không gọi taxi (từ 30/11 đến 23/12 chưa phiếu nào có taxi; 21/12 dư 6 người, 23/12 dư 3 người đều thêm xe 16 chỗ). Taxi chỉ khi hết xe hoặc phải thuê xe 16 chỗ thứ năm (quy luật 4b), tối đa 5 người. | xác nhận 30/11, sửa 21/12, 23/12 |
| 3b | Giờ về trễ hơn 19:00 từ 45 phút trở lên (vd. 20:00) thì đi chuyến khác, xe riêng (không chung xe với chuyến 19:00), chuyến đông nhất chọn xe trước. Giờ về sớm hơn hoặc bằng 19:00 (vd. 18:00) và lệch dưới 45 phút (vd. 19:15) vẫn đi chung chuyến 19:00. Hết xe thì chuyến sau in xe tạm "chưa gán xe". | 10/12, 17/12 |
| 4 | Chọn đội xe rẻ nhất, không phải ít xe nhất: thuê một xe 29 chỗ đắt hơn hai xe 16 chỗ, nên đủ xe 16 chỗ thì tách ra các xe 16 chỗ (vd. 26 người đi 2 xe 16 chỗ, không dồn lên một xe 29 chỗ). Xe 29 chỗ chỉ lấy khi không đủ xe 16 chỗ (01/12: có 3 xe 16 chỗ cho 58 người → 16 + 16 + 29). Chi phí so sánh trong code: taxi 0,8; xe 7 chỗ công ty 0,5; xe 16 chỗ 1; xe 29 chỗ 2,2; xe 45 chỗ 3,5. | 01/12, người dùng 08/12 |
| 5 | Xe 45 chỗ không tự lấy, kể cả gán cho tuyến; hết xe 16/29 chỗ thì in xe tạm "chưa gán xe". | 01/12, đối chiếu 07/12 |
| 5b | Một xe lớn (29/45 chỗ), dù dự bị hay đã gán tuyến, không thay hai xe của hai hướng. | 30/11, đối chiếu 07/12 |
| 5c | Xe 7 chỗ của công ty (6 khách, không phải taxi) là xe dự bị nhỏ: cùng số xe thì chọn đội xe có tổng sức chứa vừa nhất, nên hướng ít người (≤ 6) đi xe 7 chỗ thay vì xe 16 chỗ thứ hai. | 07/12 |
| 6 | HCM01 ưu tiên xe 60F01800, BH01 ưu tiên xe 60B06121. Xe 29 chỗ ưu tiên 51B 32914. Tài xế lấy theo danh mục xe. | 30/11, 01/12 |

### Chia người

| # | Quy luật | Nguồn |
|---|---|---|
| 7 | Ngày 2 xe: một xe đi HCM (kèm trạm linh động), một xe đi Biên Hòa. Hướng An Bình – Huỳnh Văn Lũy (cụm C, D) đi chung xe HCM nếu xe HCM chở hết, khi đó xe Biên Hòa chỉ chạy hướng BV Đồng Nai – Đại Lộ. | 30/11, 07/12 |
| 8 | Trạm dùng chung (Phước Tân, Bến Gỗ, Long Bình Tân, Vũng Tàu) lấp ghế còn trống, nên trạm này có thể đi xe HCM. | 30/11, 01/12 |
| 9 | Đông người thì chia theo cụm trạm: HCM, Cổng 11 → Đại Lộ, An Bình → Vincom, Hãng dầu → Bưu điện Tỉnh. Hai cụm ít người đi chung một xe. | các phiếu cũ, 01/12 |
| 9b | Các cụm được chia cho xe theo thứ tự HCM → B → C → D, xe nhỏ trước, xe lớn sau: xe 29 chỗ về cụm C + D khi C + D ≥ B (01/12, 15/12). | 01/12, 15/12 |
| 9b' | Đội 4 xe có một xe 29 chỗ (3 xe 16 + 1 xe 29): nếu cụm B vượt 1 xe 16 chỗ và đông hơn C + D (17/12: B 21 > C + D 19) thì xe 29 chỗ chở cụm B, còn C và D mỗi cụm đi một xe 16 chỗ. Suy ra từ một ngày. | 17/12 |
| 9c | Ngày 4 xe 16 chỗ: HCM, B (Cổng 11 → Đại Lộ), C (An Bình → Tân Mai), D (CC Thanh Bình, Huỳnh Văn Lũy) kèm Phước Tân và Vũng Tàu. | 02–04/12 |
| 9d | Trạm linh động xếp theo thứ tự Long Bình Tân, Bến Gỗ, Vũng Tàu, Phước Tân. Long Bình Tân: xe 29 chỗ của cụm C; cụm C đi xe 16 chỗ thì xe HCM hoặc xe C, xe nào còn nhiều chỗ hơn (bằng thì HCM). Bến Gỗ: như Long Bình Tân khi cụm C đi xe 16 chỗ, không thì xe HCM nếu còn dư ghế. Vũng Tàu: xe HCM nếu vừa cả trạm, không thì xe D. Phước Tân: xe HCM nếu vừa, không thì xe còn nhiều chỗ nhất. | 30/11–04/12 |
| 9d' | Ngày 4 xe 16 chỗ (HCM, B, C, D mỗi cụm một xe) thay cho 9d với Long Bình Tân, Bến Gỗ, Vũng Tàu: chọn các trạm (nguyên trạm) lên xe HCM sao cho xe HCM đầy nhất mà vẫn chừa 1 ghế (tối đa 14); chỉ lấp đủ 15 khi không thì có người dư. Ngang nhau thì ưu tiên trạm xếp trước (Long Bình Tân, Bến Gỗ, Vũng Tàu). Trạm không lên xe HCM: Vũng Tàu đi xe D rồi xe C; Phước Tân như 9d; Long Bình Tân, Bến Gỗ đi xe C hoặc D, xe nào còn nhiều chỗ hơn; không bao giờ sang xe cụm B. | 02–04/12, 08/12 |
| 9d'' | Ngày 4 xe 16 chỗ: nếu chia được để mọi xe còn dư ít nhất 1 ghế thì chia như vậy; chỉ khi không còn cách nào khác mới cho trạm Cổng 11 (đầu tuyến cụm B) sang xe HCM. Ngoại lệ duy nhất của việc cụm B không đi chung xe HCM; suy ra từ một ngày. | 10/12 |
| 4b | Mỗi chuyến tối đa 4 xe từ 16 chỗ. Khi 4 xe 16 chỗ không chở hết (> 60 người) và có xe 29 chỗ thì đổi sang 3 xe 16 chỗ + 1 xe 29 chỗ, không gọi taxi hay xe 16 chỗ thứ năm; đội xe này đầy (73 khách) mà vẫn dư vài người thì người dư đi taxi. | 15/12, 17/12 |
| 9f | Ngày có xe 29 chỗ: Bến Gỗ nhường xe HCM cho trạm Vũng Tàu nếu xe HCM không đủ chỗ cho cả hai; khi đó Bến Gỗ đi xe 29 chỗ. Suy ra từ một ngày. | 15/12 |
| 9g | Cụm B đi hai xe 16 chỗ riêng: Phước Tân lên nguyên trạm xe B đầu, các trạm B nối tiếp theo lộ trình đến khi hết chỗ, phần còn lại đi xe B sau; không tách trạm. Suy ra từ một ngày. | 15/12 |
| 9h | Đội 4 xe có xe 29 chỗ cho cụm B (16 HCM, 29 B, 16 C, 16 D): Phước Tân lên xe 29 chỗ cụm B; Long Bình Tân ưu tiên xe C (rồi D), Vũng Tàu và Bến Gỗ ưu tiên xe D (rồi C) để xe C/D đón trọn trạm Biên Hòa nếu đủ chỗ, xe HCM chỉ chạy tuyến HCM. Suy ra từ một ngày. | 17/12 |
| 9i | Khi xe 29 chỗ chở cụm C + D (16 HCM, 16 B, 29 C+D): nếu Phước Tân vừa xe HCM và xe 29 chỗ đủ chỗ cho cả Bến Gỗ + Long Bình Tân + Vũng Tàu thì Phước Tân lên xe HCM, các trạm còn lại lên hết xe 29 chỗ (không đẩy Vũng Tàu / Bến Gỗ sang xe HCM). Suy ra từ một ngày. | 18/12 |
| 9j | Ngày 3 xe 16 chỗ (HCM, B, C + D mỗi hướng một xe): trạm linh động đi xe đúng tuyến lịch trình nếu đủ chỗ: Bến Gỗ, Long Bình Tân lên xe HCM; Phước Tân lên xe cụm B; Vũng Tàu lên xe cụm C + D. Không dồn cho đầy xe HCM. Suy ra từ một ngày. | 21/12 |
| 9k | Cụm C + D vừa một xe 16 chỗ thì đi chung một xe, không cho cụm D vài người đi xe riêng; xe thứ tư chia cho cụm B. Cụm B hai xe: tách theo thứ tự trạm cho hai xe gần bằng nhau; Long Bình Tân lên xe HCM nếu vừa, Phước Tân, Bến Gỗ, Vũng Tàu lên xe B thứ hai. Suy ra từ một ngày. | 23/12 |
| 9e | Quá tải mà không trạm linh động nào chuyển nguyên được thì tách người dư từ trạm linh động đông nhất. | 02/12 |
| 10 | Không đủ chỗ: chuyển người ở trạm dùng chung sang xe còn chỗ trước, cuối cùng người ở trạm gần công ty nhất đi taxi. | xác nhận 30/11 |

### Trình bày

| # | Quy luật | Nguồn |
|---|---|---|
| 11 | Đón theo thứ tự trạm dọc đường; cùng trạm thì theo họ tên. | 30/11, 01/12 |
| 12 | Trạm viết đầy đủ hay viết tắt là một (Bệnh viện = BV, Giáo xứ = GX, Chung cư = CC…); các tên đồng nghĩa khi nhập liệu được gom chung về tên trạm chuẩn: Ngã Tư Vũng Tàu → Ngã 4 Vũng Tàu (Ajinomoto), Hai Bà Trưng → Hai Bà Trưng-ĐBP, Gò Vấp → Chợ Gò Vấp. | 01/12, 17/12 |
| 13 | Excel và PDF: tiêu đề và ngày chỉ ghi một lần ở đầu; mỗi xe một trang in, có hàng tên cột và dòng tuyến. | yêu cầu 01/12 |

## 2. Chưa có đủ dữ liệu

Cần phiếu thực tế để xác nhận hoặc sửa:

- 01/12 dùng xe 29 chỗ (3 xe) cho 58 người, còn 02–04/12 dùng 4 xe 16 chỗ cho 57 người. Đối chiếu đang coi xe có trên phiếu là xe có sẵn hôm đó; cần người dùng xác nhận 02–04/12 xe 29 chỗ có rảnh không.
- Hết xe 16 chỗ mà dư 1–5 người thì đi taxi hay thuê xe 29 chỗ: chưa có phiếu nào.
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

### 02–04/12/2026: 57 người mỗi ngày, 4 xe 16 chỗ

| Ngày | HCM | B | C | D + linh động |
|---|---|---|---|---|
| 02/12 | 12 + Long Bình Tân 2 | 12 + Phước Tân 2 | 13 + Bến Gỗ 1 | 6 + Phước Tân 5 + Vũng Tàu 4 |
| 03/12 | 12 + Long Bình Tân 1 + Bến Gỗ 1 | 15 | 13 | 6 + Phước Tân 7 + Vũng Tàu 2 |
| 04/12 | 14 + Bến Gỗ 1 | 12 | 13 + Long Bình Tân 2 | 5 + Phước Tân 7 + Vũng Tàu 3 |

Lỗi đã sửa ngày 07/12 (đối chiếu tự động lần đầu, 0/5 → 5/5 ngày):

- Code gán xe 45 chỗ cho tuyến rồi gộp cả Biên Hòa lên đó.
- Một xe 29 chỗ đã gán tuyến chở cả hai hướng ngày 30/11.
- Xe 29 chỗ gán cho tuyến BH01 thì cụm B lên xe 29 chỗ thay vì cụm C + D.
- Trạm linh động ngày 4 xe 16 chỗ đi sai xe (quy luật 9c–9e).

### 07/12/2026: 18 người, 2 xe 16 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| Biên Hòa, xe 7 chỗ | 4 | BV Đồng Nai 1, Hoa Sen 1, Tâm Hồng Phước 1, Đại Lộ 1 |
| HCM, xe 16 chỗ | 14 | Phước Tân 4, Long Bình Tân 1, Vũng Tàu 2, Ngã 3 An Bình 1, TH An Bình 1, Huỳnh Văn Lũy 1, RMK 1, Thủ Đức 1, Gò Vấp 2 |

Ghi chú của người xếp xe (07/12): cùng hướng mới gom một xe; hôm nay có 3 hướng: BV Đồng Nai – Đại Lộ; Ngã 3 An Bình – Huỳnh Văn Lũy; HCM (Vũng Tàu, RMK, Thủ Đức). Gom hay không tùy số người từng hướng.
Code xuất trước khi sửa: 1 xe 15 người gom cả 3 hướng + taxi 3 người Phước Tân. Dữ liệu đăng ký trên web hôm đó có 15 người đi xe (thiếu Long Bình Tân 1, Gò Vấp 2 so với phiếu; 5 người tự túc), web gom cả 15 người lên một xe; nay tách xe Biên Hòa 4 người riêng.

Thứ tự trạm (người dùng chốt 15/12): tính từ hướng công ty về, Ngã 4 Thủ Đức trước RMK. Code giữ nguyên; phiếu 07/12 ghi RMK trước, không lấy làm quy luật.

### 08/12/2026: 54 người, 4 xe 16 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM | 14 | Bến Gỗ 1, Vũng Tàu 3, Thủ Đức 2, RMK 2, Hàng Xanh 1, Đinh Tiên Hoàng 1, Bà Chiểu 1, Gò Vấp 3 |
| B | 14 | Cổng 11 1, Tam Hiệp 3, BV Đồng Nai 3, Hoa Sen 2, BV 7B 3, Tâm Hồng Phước 1, Đại Lộ 1 |
| D | 13 | Phước Tân 6, Long Bình Tân 2, CC Thanh Bình 1, Huỳnh Văn Lũy 4 |
| C | 13 | An Bình 2, TH An Bình 5, Bình Đa 1, Trần Quốc Toản 1, Long Quang Tự 3, Tân Mai 1 |

Code trước khi sửa cho Long Bình Tân lên xe HCM (xếp trước, xe HCM còn nhiều chỗ nhất), nên Vũng Tàu không còn chỗ, sang xe D. Người xếp xe lấy Bến Gỗ + Vũng Tàu cho xe HCM đủ 14, Long Bình Tân sang xe D. Rút ra quy luật 9d' (khớp lại cả 02–04/12).

### 10/12/2026: 59 người, 4 xe 16 chỗ + 1 xe 7 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM01, về 19:00 | 13 | Vũng Tàu 3, Cổng 11 1, Thủ Đức 2, RMK 2, Hàng Xanh 1, Đinh Tiên Hoàng 1, Gò Vấp 3 |
| BH01, về 19:00 | 14 | Tam Hiệp 3, BV Đồng Nai 3, Hoa Sen 2, BV 7B 3, Tâm Hồng Phước 2, Đại Lộ 1 |
| BH02, về 19:00 | 13 | An Bình 2, TH An Bình 5, Bình Đa 1, Trần Quốc Toản 1, Long Quang Tự 3, Tân Mai 1 |
| BH03, về 19:00 | 14 | Phước Tân 7, Long Bình Tân 2, CC Thanh Bình 1, Huỳnh Văn Lũy 4 |
| BH04, xe 7 chỗ, về 20:00 | 5 | BV 7B 2, Vũng Tàu 1, An Bình 1, Hãng dầu 1 |

Code trước khi sửa dồn cả 59 người vào 4 xe, không để ý giờ về. Rút ra quy luật 3b và 9d''. Các ngày 02–04/12 có 57 người nên không thể chừa ghế ở cả 4 xe, quy luật cũ giữ nguyên. Cũng tính thêm tiền taxi khi chọn đội xe rẻ nhất (không đổi xe 16 chỗ thành xe 7 chỗ + taxi).

### 15/12/2026: 69 người, 3 xe 16 chỗ + 1 xe 29 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM, 16 chỗ | 15 | Vũng Tàu 4, Thủ Đức 3, RMK 2, Hàng Xanh 2, Đinh Tiên Hoàng 1, Bà Chiểu 1, Gò Vấp 2 |
| B đầu, 16 chỗ | 15 | Phước Tân 7, Cổng 11 1, Tam Hiệp 3, BV Đồng Nai 4 |
| B sau, 16 chỗ | 13 | Hoa Sen 2, BV 7B 5, Tâm Hồng Phước 5, Đại Lộ 1 |
| C + D, 29 chỗ | 26 | Bến Gỗ 1, Long Bình Tân 2, Cầu Hiệp Hòa 1, An Bình 2, TH An Bình 4, Bình Đa 2, Trần Quốc Toản 1, Long Quang Tự 3, Tân Mai 1, CC Thanh Bình 1, Huỳnh Văn Lũy 8 |

Code trước khi sửa cho Bến Gỗ lên xe HCM nên Vũng Tàu không còn vừa, và tách Phước Tân ra hai xe. Rút ra quy luật 9f và 9g.

File Excel xuất từ web cùng ngày vẫn lệch vì ba lý do mà đối chiếu bằng đúng xe của phiếu không thấy: người có giờ về "Qua đêm" vẫn được xếp ghế (quy luật 1), danh mục còn nhiều xe 16 chỗ nên code lấy 5 xe 16 chỗ (quy luật 4b), và một trạm viết hai kiểu tên bị tính là hai trạm (quy luật 12). Script đối chiếu nay ghi chú thêm đội xe code chọn khi danh mục đủ xe.

### 17/12/2026: 67 người, 3 xe 16 chỗ + 1 xe 29 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM, 16 chỗ | 11 | Thủ Đức 2, RMK 2, Hàng Xanh 1, Hai Bà Trưng-ĐBP 1 (18:00), Bà Chiểu 1, Chợ Gò Vấp 4 |
| B, 29 chỗ | 27 | Phước Tân 6, Cổng 11 1, Tam Hiệp 3, BV Đồng Nai 5, Hoa Sen 2, BV 7B 5, Tâm Hồng Phước 4, Đại Lộ 1 |
| D, 16 chỗ | 14 | Bến Gỗ 1, Vũng Tàu 6, CC Thanh Bình 1, Huỳnh Văn Lũy 5, Hãng dầu 1 |
| C, 16 chỗ | 15 | Long Bình Tân 3, An Bình 3, TH An Bình 4, Trần Quốc Toản 1, Long Quang Tự 3, Tân Mai 1 |

Code trước khi sửa tách người ghi giờ về 18:00 ra xe riêng (Excel xuất tách 6 người về 18:00 sang 2 xe thêm; đối chiếu PDF tách 1 người về 18:00 ra xe thứ 5), đồng thời luôn xếp xe 29 chỗ về cụm C + D thay vì cụm B. Rút ra cập nhật quy luật 3b, 4b và thêm quy luật 9b', 9h.

### 18/12/2026: 51 người, 2 xe 16 chỗ + 1 xe 29 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM01, 16 chỗ | 13 | Phước Tân 3, Thủ Đức 2, RMK 2, Hàng Xanh 1, Đinh Tiên Hoàng-ĐBP 1, Bà Chiểu 1, Chợ Gò Vấp 3 |
| BH01, 16 chỗ | 15 | Cổng 11 1, Tam Hiệp 3, BV Đồng Nai 3, Hoa Sen 1, BV 7B 5, Tâm Hồng Phước 2 |
| BH02, 29 chỗ | 23 | Bến Gỗ 1, Long Bình Tân 3, Vũng Tàu 2, An Bình 1, TH An Bình 4, Bình Đa 1, Trần Quốc Toản 1, Long Quang Tự 3, Tân Mai 1, Vincom 1, CC Thanh Bình 1, Huỳnh Văn Lũy 4 |

Code trước khi sửa đẩy Vũng Tàu (và Bến Gỗ) lên xe HCM trước, khiến xe HCM đầy 15/15 dù xe 29 chỗ (C + D) còn dư nhiều chỗ. Rút ra quy luật 9i. Trang 3 của PDF có 1 dòng Bến Gỗ ghi chữ "STT" ở cột STT; script đọc PDF nay nhận dòng này, đủ 51 người.

Còn mở: hôm nay người sắp xe dùng 2 xe 16 + 1 xe 29 cho 51 người. Nếu danh mục còn từ 4 xe 16 chỗ thì code chọn 4 xe 16 (rẻ hơn theo quy luật 4), nên cần biết hôm đó còn xe 16 chỗ rảnh không.

### 21/12/2026: 36 người, 3 xe 16 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM | 11 | Bến Gỗ 1, Long Bình Tân 1, Thủ Đức 4, Hai Bà Trưng-ĐBP 1, Bà Chiểu 1, Chợ Gò Vấp 3 |
| Cụm B | 14 | Phước Tân 2, Cổng 11 1, Tam Hiệp 1, BV Đồng Nai 4, Hoa Sen 1, BV 7B 3, Tâm Hồng Phước 2 |
| Cụm C + D | 11 | Vũng Tàu 3, An Bình 2, TH An Bình 3, Long Quang Tự 2, Hãng dầu 1 |

Code trước khi sửa đi 2 xe đầy + taxi 6 người. Sửa quy luật 3 (dư 6 người thì thêm xe) và thêm quy luật 9j.

### 23/12/2026: 48 người, 4 xe 16 chỗ

| Xe | Số người | Trạm theo thứ tự đón (số người) |
|---|---|---|
| HCM | 14 | Long Bình Tân 1, Thủ Đức 4, RMK 2, Hàng Xanh 1, Lý Tự Trọng 2, Bà Chiểu 1, Gò Vấp 3 |
| Cụm B (1) | 9 | Cổng 11 1, Tam Hiệp 1, BV Đồng Nai 2, Hoa Sen 1, BV 7B 4 |
| Cụm B (2) | 11 | Phước Tân 2, Bến Gỗ 1, Vũng Tàu 3, Tâm Hồng Phước 4, Đại Lộ 1 |
| Cụm C + D | 14 | An Bình 3, TH An Bình 3, Bình Đa 1, Trần Quốc Toản 1, Long Quang Tự 2, Tân Mai 1, Hiệp Hòa 1, Huỳnh Văn Lũy 2 |

Code trước khi sửa đi 3 xe đầy + taxi 3 người (Phước Tân, Bến Gỗ). Sửa quy luật 3 (còn xe thì không gọi taxi) và thêm quy luật 9k.

## 4. Đối chiếu tự động hằng ngày

`node scripts/phu-troi-doi-chieu.mjs` đọc các "DS PHỤ TRỘI dd.mm.pdf" trong `DataSapXe/DSPT/` (nơi để phiếu người sắp xe đã chốt, từ 09/12/2026; rồi `datapdfs/` chỗ cũ, `DataSapXe/`, `D:\DataDieuXe`), lấy 5 ngày gần nhất, cho code xếp lại đúng danh sách người đó theo đường xuất Excel của app và so với PDF. Một ngày **ĐÚNG** khi đúng người trên từng xe (đúng tuyến, chia nhóm đúng quy luật) và đúng số xe. Biển số, tài xế, loại xe và thứ tự đón là dữ liệu tạm, khác PDF chỉ ghi vào mục "Khác PDF nhưng không tính lỗi" (người dùng chốt 07/12/2026). Kết quả có tên nhân viên nên nằm ở `exports/phu-troi-doi-chieu/` (đã gitignore). Đúng cả 5 ngày liên tiếp thì báo người dùng để deploy.

## 5. Thêm một ngày mới

1. Đọc phiếu đúng: `python scripts/phu-troi-pdf-parse.py <phiếu.pdf> <kết-quả.json>`.
2. So với file web xuất cùng ngày: số xe và người trên từng xe (bắt buộc khớp); loại xe, thứ tự đón (chỉ tham khảo).
3. Sửa cấu hình trong `src/app/services/phu-troi-station-zones.ts` hoặc `phu-troi-default-assignment.ts`; chỉ sửa logic trong `phu-troi-vehicle-packing.service.ts` khi cấu hình không diễn đạt được.
4. Thêm một test chỉ ghi trạm và số người của ngày đó vào `phu-troi-vehicle-packing.service.spec.ts`, để các ngày sau không làm hỏng ngày cũ.
5. Chạy `npx ng test --watch=false --browsers=ChromeHeadless --include="src/app/services/phu-troi*.spec.ts"`.
6. Cập nhật tài liệu này.

Khi thử bằng danh mục xe giả lập, đưa đủ mọi loại xe vào, kể cả xe 45 chỗ.

## 6. Ghi nhận từ trợ lý sắp xe

Người sắp xe gõ ý trong nút "Trợ lý sắp xe" (góc phải dưới app). Mỗi ý là một ghi nhận: ý tưởng, đề xuất quy luật, hoặc chốt quy luật. Trạng thái: chờ quyết → đã chốt (bấm "Chốt" hai lần) → đã áp dụng (khi đã vào code + docs); hoặc đã bỏ.

Hiện chạy LOCAL (người dùng chốt 09/12/2026: giữ nguyên bản trên Firebase, bản dev local để thử trợ lý và cùng Claude học quy luật):

- Chạy `npm run dev:tro-ly` (server trợ lý ở 127.0.0.1:4320 + `ng serve`; cổng 4200 bận thì thêm `-- --cong-web 4201`). Bản dev chuyển `/api` sang server qua `proxy.conf.json`.
- Server ghi thẳng vào `DataSapXe/ChatBotGhiNhan/`: `ghi-nhan.json` (toàn bộ), `ghi-nhan.md` (người đọc), `cho-ap-dung.json` (quy luật đã chốt chưa áp dụng). Thư mục này gitignore, không commit.
- Tab "Quy luật hiện hành" đọc thẳng bảng mục 1 của tài liệu này.
- Bản build production (Firebase) dùng Firestore collection `ghiNhanSapXe`; chỉ bật khi deploy `firestore.rules`, lúc đó kéo về bằng `node scripts/phu-troi-chatbot.mjs dong-bo`.

Nguồn học có hai: phiếu phụ trội xếp tay (mục 4, 5; để ở `DataSapXe/DSPT`) và quy luật người sắp xe đã chốt qua trợ lý. Hai nguồn mâu thuẫn thì không tự quyết, ghi [CHỜ DUYỆT] ở mục 2.

Áp một quy luật đã chốt:

1. Đọc `DataSapXe/ChatBotGhiNhan/cho-ap-dung.json`.
2. Áp vào cấu hình / code như mục 5, thêm test, ghi vào bảng mục 1 với nguồn "trợ lý dd/mm" (không ghi tên người), chạy lại đối chiếu để không làm hỏng các ngày đã khớp.
3. Đánh dấu xong: `node scripts/phu-troi-chatbot.mjs da-ap-dung <mã> --ghi-chu "quy luật 9f, PR <số>"`.
4. Bảng mục 1 đổi thì chạy `node scripts/phu-troi-chatbot.mjs quy-luat` để cập nhật `public/quy-luat-phu-troi.json` (dùng cho bản build), commit cùng docs.

Trợ lý chưa dùng AI: nhận dạng loại ý, số quy luật ("luật 9d") và ngày phiếu ("01/12") bằng từ khoá (`src/app/services/phu-troi-chatbot.ts`). Việc hiểu ý và học quy luật do Claude làm khi đọc `cho-ap-dung.json`.
