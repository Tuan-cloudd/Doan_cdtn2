# StudyShare - Báo cáo kết quả kiểm thử

**Ngày chạy:** 12/12/2026
**Môi trường:** Windows, Node.js 24.14.0, npm 11.9.0

## Kiểm thử tự động

| Phạm vi | Lệnh chạy | Đạt | Không đạt |
|---|---|---:|---:|
| Backend | `cd backend; npm test` | 55 | 0 |
| Frontend | `cd frontend; npm test` | 17 | 0 |
| Chạy toàn bộ kèm coverage | `node --test --experimental-test-coverage` (thư mục gốc) | 72 | 0 |

Kết quả coverage của lần chạy toàn bộ:

| Chỉ số | Kết quả |
|---|---:|
| Dòng lệnh | 54.48% |
| Nhánh | 78.15% |
| Hàm | 44.63% |

So với mốc trước đó là 29 test và coverage dòng 47.11%, bộ test hiện có thêm 43 test đạt và coverage dòng tăng 7.37 điểm phần trăm. Coverage chỉ tính các tệp JavaScript được Node test runner đưa vào lần chạy; chưa đại diện cho toàn bộ giao diện React/trình duyệt hoặc kiểm thử tích hợp với database.

Các trường hợp kiểm thử bổ sung bao gồm tìm kiếm/lọc tài liệu, khớp tên người đăng tiếng Việt, phân trang và khoảng ngày, kiểm tra dữ liệu xác thực, bộ sưu tập/báo cáo/thông báo, phản hồi HTTP health/CORS/bảo mật/404 và các tiện ích kiểm tra dữ liệu, phân trang phía frontend.

## Đo hiệu năng HTTP cục bộ

| Endpoint | Số yêu cầu | Số luồng đồng thời | Thành công | Tổng thời gian | p50 | p95 | Cao nhất |
|---|---:|---:|---:|---:|---:|---:|---:|
| `GET /health` | 100 | 20 luồng | 100/100 | 143.0 ms | 21.16 ms | 53.02 ms | 56.41 ms |

Đây là phép đo mô phỏng endpoint kiểm tra trạng thái, chạy ngay trong tiến trình. p50 là độ trễ trung vị; p95 là độ trễ mà 95% yêu cầu không vượt quá. Kết quả **không** đo tìm kiếm tài liệu, truy vấn MongoDB, thao tác tệp, lưu lượng hoặc hiệu năng production. Test controller dùng mock cho các lệnh MongoDB; môi trường hiện không có MongoDB cục bộ để đo hiệu năng với database thật.

## Build frontend

Lệnh `cd frontend; npm run build` chạy thành công. Vite có cảnh báo một số gói JavaScript sau khi nén lớn hơn 500 kB.

## Chạy lại kiểm thử

```powershell
cd backend
npm test

cd ..\frontend
npm test

cd ..
node --test --experimental-test-coverage
```
