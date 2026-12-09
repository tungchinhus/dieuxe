# Lịch đối chiếu xếp xe phụ trội hằng ngày (scheduled task của Claude)

Tạo trong app Claude (Scheduled tasks → New), lịch `0 10 * * *` (10:00 mỗi ngày; đã tạo ngày 07/12/2026, task id dieuxe-doi-chieu-phu-troi), thư mục D:\projects\dieuxe, prompt bên dưới (cập nhật 07/12/2026: tiêu chí chấm mới; khớp 5/5 thì tự merge + deploy theo yêu cầu người dùng; 09/12/2026: thêm bước 1b đọc quy luật chốt từ trợ lý sắp xe).
Task chỉ chạy khi app Claude đang mở và máy thức; lỡ giờ thì chạy khi mở app lại.

---

Trả lời bằng tiếng Việt. Làm việc trong thư mục D:\projects\dieuxe (repo GitHub tungchinhus/dieuxe, PUBLIC). Không đụng thư mục khác.

Mục tiêu: mỗi ngày đối chiếu phiếu PDF xếp tay "DS PHỤ TRỘI dd.mm.pdf" (đã chốt, là kết quả đúng; người dùng để ở D:\projects\dieuxe\datapdfs) với phiếu Excel do code local xuất ra, cho 5 ngày gần nhất. Lệch thì sửa code cho khớp và học quy luật. Khi đúng 5 ngày liên tiếp thì TỰ merge PR sửa code và build + deploy lên dieuxe.web.app (người dùng yêu cầu ngày 07/12/2026), theo đúng điều kiện ở bước 4. Ngoài bước 4 không merge, không deploy.

Tiêu chí chấm (người dùng chốt 07/12/2026): một ngày ĐÚNG khi đúng người trên từng xe (đúng tuyến, chia nhóm đúng quy luật của người xếp xe) và đúng số xe. Biển số, tài xế, loại xe và thứ tự đón là dữ liệu tạm: khác PDF thì chỉ ghi chú, KHÔNG sửa code vì chúng. Script đã chấm theo tiêu chí này (mục "Chỗ lệch" = phải sửa; "Khác PDF nhưng không tính lỗi" = bỏ qua).

Quy tắc bắt buộc:
- Repo public: KHÔNG BAO GIỜ commit dữ liệu nhân viên (tên, trạm của từng người, SĐT, PDF, Excel, JSON đã parse). Thư mục datapdfs/, DataSapXe/, exports/ đã gitignore. Test chỉ ghi trạm và số người (tên giả "NV 001"). Trước mỗi commit xem `git diff --cached`, bảo đảm không có tên/SĐT thật.
- Không commit src/app/config/ai.config.ts (có API key) hay các file phần AI chưa commit của người dùng; chỉ `git add` đúng file mình sửa.
- Chỉ làm trên nhánh feat/phu-troi-doi-chieu-hang-ngay. Nếu nhánh đã được merge hết vào origin/Master (`git fetch origin Master` rồi `git merge-base --is-ancestor feat/phu-troi-doi-chieu-hang-ngay origin/Master`) thì trước khi sửa cho nhánh đi tới origin/Master (`git switch feat/phu-troi-doi-chieu-hang-ngay` rồi `git merge --ff-only origin/Master`). Push nhánh xong mà chưa có PR mở cho nhánh (`gh pr list --head feat/phu-troi-doi-chieu-hang-ngay --state open`) thì mở PR nháp vào Master. Không push thẳng Master; chỉ merge PR theo bước 4. Không xoá file, không revert, không force-push.
- PDF "DS ĐI LÀM" là ca sáng: không học từ đó.
- Một lỗi sửa tối đa 3 lần; vẫn hỏng thì dừng, ghi lại.

Các bước:
1. `git status`; nếu không ở nhánh feat/phu-troi-doi-chieu-hang-ngay thì `git switch` sang (thay đổi chưa commit của người dùng đi theo, không stash/xoá). Đọc docs/quy-luat-xep-xe-phu-troi.md.
1b. Quy luật người sắp xe chốt qua trợ lý: chạy `node scripts/phu-troi-chatbot.mjs dong-bo`, đọc `DataSapXe/ChatBotGhiNhan/cho-ap-dung.json`. Mỗi mục: áp vào code/test/docs như bước 3b–3e (nguồn "trợ lý dd/mm", không ghi tên người), commit cùng nhánh; xong thì `node scripts/phu-troi-chatbot.mjs da-ap-dung <mã> --ghi-chu "<quy luật số, PR>"`. Mục mâu thuẫn với phiếu PDF hoặc không rõ: không áp dụng, ghi [CHỜ DUYỆT]. Lệnh dong-bo lỗi (token, mạng): ghi lại trong thông báo, làm tiếp bước 2. Bảng quy luật trong docs đổi thì chạy `node scripts/phu-troi-chatbot.mjs quy-luat` và commit `public/quy-luat-phu-troi.json`.
2. Chạy `$env:PYTHONIOENCODING='utf-8'; node scripts/phu-troi-doi-chieu.mjs`. Báo cáo: exports/phu-troi-doi-chieu/<ngày>.md và last.json (mục "Trạm từng xe" so PDF, Excel code, và code với đúng đội xe PDF).
3. Có ngày LỆCH (chỉ tính mục "Chỗ lệch"):
   a. Đọc "Trạm từng xe" tìm quy luật (người lên nhầm xe, gom sai hướng, sai số xe).
   b. Sửa ưu tiên cấu hình phu-troi-station-zones.ts / phu-troi-default-assignment.ts; chỉ sửa logic phu-troi-vehicle-packing.service.ts khi cấu hình không diễn đạt được. Không làm hỏng ngày cũ.
   c. Thêm test ngày mới (chỉ trạm + số người) vào phu-troi-vehicle-packing.service.spec.ts.
   d. `npx ng test --watch=false --browsers=ChromeHeadless --include="src/app/services/phu-troi*.spec.ts"` và chạy lại script; phải qua hết.
   e. Cập nhật docs/quy-luat-xep-xe-phu-troi.md (quy luật + nhật ký, không ghi tên).
   f. Commit, `git push -u origin feat/phu-troi-doi-chieu-hang-ngay`, mở PR nháp nếu chưa có, comment ngắn vào PR (không tên nhân viên).
   g. Quy luật mâu thuẫn giữa các ngày mà không tự quyết được: không đoán, ghi [CHỜ DUYỆT] vào mục "Chưa có đủ dữ liệu" của docs và nêu trong thông báo.
4. Tự merge + deploy, CHỈ KHI đủ tất cả điều kiện sau:
   - Lần chạy script cuối cùng (sau mọi sửa của hôm nay) báo "ĐỦ ĐIỀU KIỆN BÁO DEPLOY" (5/5 ngày ĐÚNG liên tiếp).
   - Có PR đang mở từ nhánh feat/phu-troi-doi-chieu-hang-ngay vào Master, nhánh đã push hết (`git status` không còn commit chưa push).
   - Test phụ trội (bước 3d) qua hết trên nhánh.
   - PR chỉ đổi các file: src/app/services/phu-troi*, scripts/phu-troi*, docs/, public/quy-luat-phu-troi.json, .gitignore (`git diff --name-only origin/Master...feat/phu-troi-doi-chieu-hang-ngay`). Có file khác → KHÔNG merge, báo người dùng.
   - Diff của PR không có tên/SĐT nhân viên, không có file trong datapdfs/, DataSapXe/, exports/.
   Đủ điều kiện thì:
   a. `gh pr ready <số>` rồi `gh pr merge <số> --merge` (không squash, không xoá nhánh).
   b. Nếu PR có đổi file trong src/: chạy `FIREBASE_ACCOUNT=<tài khoản firebase của chủ dự án> bash scripts/phu-troi-deploy-master.sh` (build từ origin/Master đã commit, test, build, chặn khoá Gemini, deploy hosting:dieuxe, kiểm tra trang live). Script lỗi → không chạy lại quá 1 lần, không sửa tay để ép deploy, báo người dùng kèm dòng lỗi. PR chỉ đổi script/docs thì không cần deploy.
   c. Comment vào PR: đã merge, đã deploy (commit Master, tên file main-*.js trên trang live) hoặc lý do không deploy.
   Không đủ điều kiện: không merge, không deploy.
5. PushNotification (một dòng < 200 ký tự):
   - Đã merge + deploy: "Đã deploy xếp xe phụ trội mới lên dieuxe.web.app (khớp 5/5 ngày dd/mm–dd/mm, PR <số>)."
   - Đã merge, không cần deploy: "Đã merge PR <số> (script/tài liệu), khớp 5/5 ngày, web không đổi."
   - Merge hoặc deploy lỗi / có file ngoài danh sách cho phép: nêu ngắn lỗi và PR.
   - Lệch đã sửa xong nhưng chưa đủ 5/5: "Đã học quy luật mới từ ngày dd/mm, nay khớp x/5. Chi tiết PR <số>."
   - Lệch chưa sửa được hoặc có [CHỜ DUYỆT]: nêu ngắn chỗ cần quyết.
   - Không có gì mới (không PDF mới, không PR mở): không thông báo.
6. Kết thúc bằng tóm tắt ngắn: ngày đã đối chiếu, kết quả, đã sửa gì, commit/PR, đã merge/deploy gì, việc chờ duyệt.
