# Kế hoạch hoàn thiện Robot AI Mini Studio

Áp dụng cho **Mini và Mini Pro**. Các số phiên bản dưới đây là mốc dự kiến. Ưu tiên V1.1–V1.7 để có thể so sánh thiết kế và chốt danh sách mua hàng.

## V1.0 — Nền tảng hiện có

Ứng dụng có mô hình 3D, chế độ tách rời, lắp ráp, đi dây và sơ đồ nguyên lý. Trình thiết kế cho phép di chuyển linh kiện, xoay theo bước 90°, chỉnh khung, nối chân thủ công, lưu cục bộ, nhập và xuất JSON, xuất STL thân và nắp.

Một số kích thước và vị trí chân vẫn là ước lượng. Kiểm tra va chạm và điện mới ở mức cơ bản. Cần đối chiếu linh kiện thật trước khi in khung và cấp nguồn.

## V1.1 — Đo đạc và bố trí 3D

- [ ] Dùng chung dữ liệu vị trí, hướng xoay, chân và dây cho hai mẫu. Giữ khả năng mở thiết kế cũ.
- [ ] Đo giữa hai điểm và hai bề mặt, hiển thị kích thước theo mm ngay trên mô hình.
- [ ] Di chuyển và xoay tự do quanh X, Y, Z. Cập nhật vị trí chân và đầu dây khi xoay.
- [ ] Bắt điểm, căn tâm, căn mép, chọn nhóm, nhân bản, xóa và khóa vị trí.
- [ ] Ẩn, hiện, chỉnh độ trong suốt, cắt lớp và xem từ sáu hướng.
- [ ] Tối ưu thao tác chạm và bảng công cụ thu gọn trên điện thoại.

**Kiểm tra trước khi hoàn thành** — Mở thiết kế cũ của cả hai mẫu, xoay một mạch đang nối dây, đo khoảng hở, hoàn tác, lưu và mở lại. Đối chiếu tọa độ chân và số đo trên máy tính và điện thoại.

## V1.2 — Thư viện linh kiện

- [ ] Thêm, thay và xóa bo mạch, động cơ, driver, nguồn, LCD, camera, âm thanh, cảm biến, đầu nối và phụ kiện cơ khí.
- [ ] Ghi kích thước, khối lượng, lỗ vít, chân, khoảng cắm dây, điện áp, dòng, giá, link mua, datasheet và mẫu tương thích.
- [ ] Phân biệt dữ liệu ước lượng, theo tài liệu và đã đo thực tế. Cho phép sửa thông số, nhập STL và GLB.
- [ ] Cảnh báo dây mất kết nối khi thay linh kiện.

## V1.3 — Khung và in 3D

- [ ] Chỉnh số tầng, cao độ, biên dạng, độ dày đáy và thành.
- [ ] Tạo lỗ, trụ vít, gá động cơ, khay pin, gá LCD, camera và loa.
- [ ] Thêm khe gió, lỗ luồn dây, ngàm, nắp tháo rời và dung sai in.
- [ ] Xuất STL riêng từng chi tiết và bản vẽ PDF. Kiểm tra kích thước và độ kín của từng khối.

## V1.4 — Đi dây và sơ đồ

- [ ] Đồng bộ hai chiều giữa dây 3D và sơ đồ nguyên lý, cập nhật mô hình lắp hoàn chỉnh.
- [ ] Giữ thao tác kéo dây thủ công khi thêm tìm đường tự động tránh vật cản.
- [ ] Chọn cỡ AWG, đường kính ngoài, đầu nối, bó dây và điểm cố định.
- [ ] Kiểm tra bán kính uốn, khoảng tháo giắc và xuất bảng đấu nối kèm chiều dài từng dây và tổng lượng cần mua.

## V1.5 — Kiểm tra toàn bộ thiết kế

- [ ] Kiểm tra giao nhau theo hình dạng linh kiện, nắp, khung, dây và vùng bánh xe quay.
- [ ] Kiểm tra tầm nhìn camera, cảm biến và khoảng thao tác với vít, USB, đầu nối.
- [ ] Kiểm tra ngắn mạch, điện áp, GPIO, nguồn, GND, tải driver, dòng khởi động, dòng kẹt, pin và BMS.
- [ ] Ước tính khối lượng, trọng tâm, tải từng bánh, tỷ lệ sử dụng không gian và thời lượng pin.
- [ ] Tách lỗi, cảnh báo và mục thiếu dữ liệu. Cho phép chọn từng lỗi để xem vị trí trên mô hình.

## V1.6 — Tối ưu tự động

- [ ] Đề xuất cách bố trí linh kiện, vị trí pin, số tầng, kích thước khung và đường dây.
- [ ] So sánh phương án theo kích thước, độ cân bằng, hiệu năng, thời lượng pin, khả năng lắp và chi phí.
- [ ] Giữ vị trí đã khóa, kiểm tra lại phương án và cho xem trước khi áp dụng.

## V1.7 — Dự án và mua hàng

- [ ] Tạo dự án trống hoặc từ mẫu, đặt tên, lưu nhiều bản, so sánh, sao lưu và khôi phục.
- [ ] Tạo danh sách linh kiện theo thiết kế, tính chi phí, đánh dấu đã mua và đính kèm link Shopee Việt Nam.
- [ ] Xuất Excel và PDF. Chia sẻ bằng đường dẫn khi có dịch vụ lưu trữ.

**Trước khi mua** — Đối chiếu đúng biến thể linh kiện, kiểm tra các cảnh báo còn mở và rà lại số lượng. Sau khi nhận hàng, đo lại linh kiện, cập nhật thiết kế rồi in thử các vị trí lắp quan trọng.

## V2.0 — Mô phỏng

- [ ] Mở rộng lái thử Mecanum với gia tốc, vật cản, va chạm và joystick cảm ứng.
- [ ] Mô phỏng camera, cảm biến, tránh vật cản, biểu cảm LCD và tiêu thụ điện.

## V2.1 — Firmware và robot thật

- [ ] Sinh cấu hình GPIO và dự án PlatformIO cho phần cứng được hỗ trợ.
- [ ] Hỗ trợ nạp USB trên trình duyệt tương thích và cập nhật OTA.
- [ ] Điều khiển qua Wi-Fi, xem camera, pin và đồng bộ trạng thái với mô hình.
- [ ] Kiểm thử từng động cơ, cảm biến, micro, loa và LCD trên phần cứng thật.

## V2.2 — Hoàn thiện ứng dụng

- [ ] Hoàn thiện giao diện sáng và tối, chế độ cơ bản và nâng cao, hướng dẫn người mới.
- [ ] Hỗ trợ cài đặt PWA, ngoại tuyến, tự lưu và đồng bộ tùy chọn khi có máy chủ.
- [ ] Kiểm tra hiệu năng 3D và toàn bộ quy trình trên điện thoại, máy tính bảng và máy tính.

## Theo dõi tiến độ

Chỉ đánh dấu hoàn thành sau khi kiểm thử trên cả Mini và Mini Pro. Ghi lại những giới hạn còn tồn tại, đặc biệt là các bước cần xác nhận bằng phần cứng.
