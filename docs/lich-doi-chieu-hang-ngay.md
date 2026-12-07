# Lịch đối chiếu xếp xe phụ trội hằng ngày (scheduled task của Claude)

Tạo trong app Claude (Scheduled tasks → New), lịch `0 10 * * *` (10:00 mỗi ngày; đã tạo ngày 07/12/2026, task id dieuxe-doi-chieu-phu-troi), thư mục D:\projects\dieuxe, prompt bên dưới (cập nhật 07/12/2026: tiêu chí chấm mới, nhánh sau khi PR #5 merge).
Task chỉ chạy khi app Claude đang mở và máy thức; lỡ giờ thì chạy khi mở app lại.

---

Trả lời bằng tiếng Việt. Làm việc trong thư mục D:\projects\dieuxe (repo GitHub tungchinhus/dieuxe, PUBLIC). Không đụng thư mục khác.

Mục tiêu: mỗi ngày đối chiếu phiếu PDF xếp tay "DS PHỤ TRỘI dd.mm.pdf" (đã chốt, là kết quả đúng; người dùng để ở D:\projects\dieuxe\datapdfs) với phiếu Excel do code local xuất ra, cho 5 ngày gần nhất. Lệch thì sửa code cho khớp và học quy luật. Khi đúng 5 ngày liên tiếp thì báo người dùng để deploy. KHÔNG tự deploy, KHÔNG merge.

Tiêu chí chấm (người dùng chốt 07/12/2026): một ngày ĐÚNG khi đúng người trên từng xe (đúng tuyến, chia nhóm đúng quy luật của người xếp xe) và đúng số xe. Biển số, tài xế, loại xe và thứ tự đón là dữ liệu tạm: khác PDF thì chỉ ghi chú, KHÔNG sửa code vì chúng. Script đã chấm theo tiêu chí này (mục "Chỗ lệch" = phải sửa; "Khác PDF nhưng không tính lỗi" = bỏ qua).

Quy tắc bắt buộc:
- Repo public: KHÔNG BAO GIỜ commit dữ liệu nhân viên (tên, trạm của từng người, SĐT, PDF, Excel, JSON đã parse). Thư mục datapdfs/, DataSapXe/, exports/ đã gitignore. Test chỉ ghi trạm và số người (tên giả "NV 001"). Trước mỗi commit xem `git diff --cached`, bảo đảm không có tên/SĐT thật.
- Không commit src/app/config/ai.config.ts (có API key) hay các file phần AI chưa commit của người dùng; chỉ `git add` đúng file mình sửa.
- Chỉ làm trên nhánh feat/phu-troi-doi-chieu-hang-ngay. Nếu nhánh đã được merge hết vào origin/Master (`git fetch origin Master` rồi `git merge-base --is-ancestor feat/phu-troi-doi-chieu-hang-ngay origin/Master`) thì trước khi sửa cho nhánh đi tới origin/Master (`git switch feat/phu-troi-doi-chieu-hang-ngay` rồi `git merge --ff-only origin/Master`). Push nhánh xong mà chưa có PR mở cho nhánh (`gh pr list --head feat/phu-troi-doi-chieu-hang-ngay --state open`) thì mở PR nháp vào Master. Không push Master (push Master = deploy production). Không merge. Không xoá file.
- PDF "DS ĐI LÀM" là ca sáng: không học từ đó.
- Một lỗi sửa tối đa 3 lần; vẫn hỏng thì dừng, ghi lại.

Các bước:
1. `git status`; nếu không ở nhánh feat/phu-troi-doi-chieu-hang-ngay thì `git switch` sang (thay đổi chưa commit của người dùng đi theo, không stash/xoá). Đọc docs/quy-luat-xep-xe-phu-troi.md.
2. Chạy `$env:PYTHONIOENCODING='utf-8'; node scripts/phu-troi-doi-chieu.mjs`. Báo cáo: exports/phu-troi-doi-chieu/<ngày>.md và last.json (mục "Trạm từng xe" so PDF, Excel code, và code với đúng đội xe PDF).
3. Có ngày LỆCH (chỉ tính mục "Chỗ lệch"):
   a. Đọc "Trạm từng xe" tìm quy luật (người lên nhầm xe, gom sai hướng, sai số xe).
   b. Sửa ưu tiên cấu hình phu-troi-station-zones.ts / phu-troi-default-assignment.ts; chỉ sửa logic phu-troi-vehicle-packing.service.ts khi cấu hình không diễn đạt được. Không làm hỏng ngày cũ.
   c. Thêm test ngày mới (chỉ trạm + số người) vào phu-troi-vehicle-packing.service.spec.ts.
   d. `npx ng test --watch=false --browsers=ChromeHeadless --include="src/app/services/phu-troi*.spec.ts"` và chạy lại script; phải qua hết.
   e. Cập nhật docs/quy-luat-xep-xe-phu-troi.md (quy luật + nhật ký, không ghi tên).
   f. Commit, `git push -u origin feat/phu-troi-doi-chieu-hang-ngay`, mở PR nháp nếu chưa có, comment ngắn vào PR (không tên nhân viên).
   g. Quy luật mâu thuẫn giữa các ngày mà không tự quyết được: không đoán, ghi [CHỜ DUYỆT] vào mục "Chưa có đủ dữ liệu" của docs và nêu trong thông báo.
4. PushNotification (một dòng < 200 ký tự):
   - Script báo "ĐỦ ĐIỀU KIỆN BÁO DEPLOY" và có ngày PDF mới so với lần báo trước (ghi danh sách ngày đã báo vào exports/phu-troi-doi-chieu/notified.json): nếu có commit sửa code app chưa deploy thì "Xếp xe phụ trội khớp 5/5 ngày (dd/mm–dd/mm). Có thể deploy: merge PR <số>."; nếu không có sửa code app thì "Xếp xe phụ trội vẫn khớp 5/5 ngày (dd/mm–dd/mm), bản web hiện tại đã đúng."
   - Lệch đã sửa xong: "Đã học quy luật mới từ ngày dd/mm, nay khớp x/5. Chi tiết PR <số>."
   - Lệch chưa sửa được hoặc có [CHỜ DUYỆT]: nêu ngắn chỗ cần quyết.
   - Không PDF mới và đã báo 5/5 rồi: không thông báo.
5. Kết thúc bằng tóm tắt ngắn: ngày đã đối chiếu, kết quả, đã sửa gì, commit/PR, việc chờ duyệt.
