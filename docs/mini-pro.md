# Robot AI Mini Pro Ø48

Mở **Mini Pro** trong thanh chế độ xem. Chọn **Tách ba tầng** để rà khoảng lắp. Chọn từng linh kiện để xem kích thước bao. Chế độ đường tín hiệu minh họa kết nối logic giữa các bo.

| Hạng mục | Kích thước hoặc cách bố trí |
| --- | --- |
| Kích thước bao mục tiêu | Dài 114 × rộng 140 × cao 78 mm, gồm bánh |
| Truyền động | 4 bánh Ø48, tâm bánh tại X = ±56 và Z = ±33 mm, trục cao 24 mm |
| Ba tấm gá | 82 × 96 × 3 mm, tâm theo chiều cao tại 14, 38 và 59 mm |
| Lỗ tấm gá | 4 lỗ Ø2,5 mm, tâm cách nhau 72 × 86 mm |
| Mặt trước | Camera Sense trên LCD ST7789, cảm biến ToF bên dưới |
| Gầm và mặt bên | QRE1113 ở bốn góc gầm, VL53L0X theo bốn hướng |
| Đo mẫu trước | Cả cổng USB-C, dây gập, đuôi encoder, đầu nối pin và khoảng tháo lắp |

Hai khe 5 × 12 mm ở hai bên DevKit dành cho dây đi xuyên tầng. Tầng trên chứa thêm INA226 và cầu chì. Khoảng hở danh định trên pin là 4 mm, trên DevKit và mạch 6 V là 5 mm. Đo độ cao giắc, mối hàn và bán kính uốn dây trước khi in.

## Phân bổ kết nối để làm mẫu

Mở [sơ đồ Mini Pro](https://mrdinhhoa.github.io/RobotAIMini/?xe=pro&xem=schematic) và chọn bo hoặc dây để tra hai đầu nối. Có thể tải SVG hoặc in A3. Sơ đồ thể hiện tên chân dự kiến, không mô tả vị trí vật lý của chân trên bo. AI3 là đầu ra 3,3 V của XIAO, tách riêng khỏi 3V3 của DevKit. Hai bo dùng chung GND. Kiểm tra dòng tải từng nguồn, mức logic encoder và QRE, chân nSLEEP của driver và BLK của LCD trước khi cấp điện.

| Thiết bị | Kết nối dự kiến |
| --- | --- |
| ESP32-S3 DevKitC-1 N16R8 | 8 chân PWM cho 2 DRV8833, 2 chân I²C cho cảm biến, 2 chân UART cho XIAO. Dự kiến PWM dùng GPIO4–11, I²C GPIO12–13, UART GPIO17–18. |
| RP2040-Zero | Đọc 8 tín hiệu A/B của bốn encoder, 4 ngõ QRE1113 và 1 ngõ TTP223. Dự kiến GP0–7 cho encoder, GP8–11 cho QRE1113, GP12 cho TTP223 và GP14–15 cho I²C. Kiểm tra đúng phiên bản bo và thứ tự chân trước khi đấu. |
| I²C trên DevKit | TCA9548A tách bốn VL53L0X. MPU6050, INA226 và RP2040 nằm trên bus chính. Địa chỉ minh họa 0x70, 0x68, 0x40 và 0x32 tương ứng. Xác nhận điện trở kéo lên 3,3 V và địa chỉ thực tế. |
| XIAO ESP32S3 Sense | Camera và mic PDM dùng kết nối của Sense. Phân bổ thử LCD D4 (MOSI), D5 (SCK), D2 (DC), D3 (CS), D1 (RESET), ampli D8 (LRC), D9 (BCLK), D10 (DIN), UART D6/D7. Chưa dùng khe microSD vì có thể dùng chung chân với ampli. Kiểm tra cấp nguồn và điều khiển đèn nền theo module LCD thật. |
| Nguồn | Pin 2S qua bảo vệ, công tắc và cầu chì. Nhánh 6 V cấp driver, nhánh 5 V cấp các bo hỗ trợ đầu vào 5 V. Dùng tín hiệu 3,3 V và mát chung. Chọn bộ nguồn theo dòng đỉnh đã đo. |

Dùng RP2040 trong mẫu đầu để dành chân cho encoder và cảm biến gầm. Firmware DevKit cần tự dừng khi mất lệnh lái hoặc mất dữ liệu cảm biến gầm. Thử cơ chế dừng khi kê bánh lên trước, sau đó thử trên sàn với tốc độ thấp. Mỗi QRE1113 cần hiệu chuẩn trên bề mặt thực tế.

## Mẫu cơ khí

Chạy `npm run export:pro-deck` để tạo `dist-pro/mini-pro-tam-ga-thu.stl`. STL dùng milimet và chung hình học với tấm gá hiển thị trong ứng dụng. Mẫu này có bốn lỗ trụ để kiểm tra khoảng cách. Cần số đo linh kiện thực tế để đặt lỗ bắt bo, thêm gá motor và chốt lắp vỏ. Vỏ Mini Pro dùng nóc cong R16, mặt trước nghiêng 6° và viền cam rộng 3,8 mm. Tấm gá có khe 42 × 6 mm ở mép trước để chừa chỗ cho LCD. Chưa có tệp STEP.

## Điểm đấu dây trong Thiết kế 3D

Tọa độ đo từ tâm khối bao khi linh kiện chưa xoay. Trục X ngang, Y cao, Z hướng về đầu xe. Khi xoay linh kiện, điểm nối và hướng thoát dây xoay cùng. Các bo điều khiển Pro được đặt với USB hướng về −X. Chỉ các chân được đưa vào thư viện mới có thể chọn.

| Bo | Căn cứ đặt chân |
| --- | --- |
| ESP32-S3-DevKitC-1 v1.1 | [Bảng J1 của Espressif](https://github.com/espressif/esp-dev-kits/blob/master/docs/en/esp32-s3-devkitc-1/user_guide_v1.1.rst) và [hướng bo](https://github.com/espressif/esp-dev-kits/blob/master/docs/_static/esp32-s3-devkitc-1/ESP32-S3_DevKitC-1_pinlayout_v1.1.jpg). Dùng 3V3 ở J1.1 và GND ở J1.22. IO17 và IO18 ở J1.10 và J1.11. |
| RP2040-Zero | [Mẫu KiCad cộng đồng](https://github.com/CountParadox/RP2040-Zero-Kicad) có GP0–8 và GP14–15 ở cạnh dài, GP9–13 ở cạnh ngắn. Bước danh định 2,54 mm. Cần đo lại trên bo Waveshare hoặc bo thay thế. |
| XIAO ESP32S3 Sense | [Bảng chức năng của Seeed](https://github.com/Seeed-Studio/wiki-documents/blob/docusaurus-version/sites/en/docs/Sensor/SeeedStudio_XIAO/SeeedStudio_XIAO_ESP32S3/XIAO_ESP32S3_Getting_Started.md) và hai hàng chân theo mẫu XIAO của Mini. B2B biểu diễn một đầu nối cả cụm Sense. |
| DRV8833, MAX98357A, ST7789, VL53L0X | Dùng thứ tự chân và kích thước tham chiếu của Mini. Đối chiếu nhãn VM/VCC, EEP, BLK và chiều lắp trước khi dùng. |
| Các module còn lại | Mô hình ước tính. Kiểm tra đặc biệt thứ tự dây giắc encoder, các cực nguồn, mạch TCA9548A và cảm biến gầm. |

Tên chân và thứ tự hàng chân không xác nhận kích thước hoặc chiều cao đầu nối. Nút phân phối 5V, 6V, 3V3, AI3 và GND là điểm logic. Để dùng số đo của module cụ thể, mở **Vị trí và hướng ra dây** ở đầu A hoặc B. Chọn **Áp dụng** để cập nhật các dây cùng chân và lưu trong JSON. **Mặc định** khôi phục vị trí tham chiếu.
