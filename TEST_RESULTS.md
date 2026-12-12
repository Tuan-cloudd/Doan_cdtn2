# StudyShare - Báo cáo kết quả kiểm thử

**Ngày chạy:** 12/12/2026
**Môi trường:** Windows, Node.js 24.14.0, npm 11.9.0

## Kiểm thử tự động

| Phạm vi | Lệnh chạy | Đạt | Không đạt |
|---|---|---:|---:|
| Backend unit/controller/model | `cd backend; npm test` | 78 | 0 |
| Backend tích hợp API + MongoDB tạm thật | `cd backend; npm run test:integration` | 13 | 0 |
| Frontend | `cd frontend; npm test` | 17 | 0 |
| Backend toàn bộ | `cd backend; npm run test:all` | 91 | 0 |
| Unit + frontend kèm coverage | `node --test --experimental-test-coverage` (thư mục gốc) | 95 | 0 |

**Tổng số test đã chạy qua các suite độc lập: 108, tất cả đều đạt.** `npm run test:all` chạy 91 test backend; 17 test frontend chạy bằng `npm test` trong thư mục `frontend`.

GitHub Actions đã chạy thành công cho commit `b8ccf79` trên Ubuntu/Node.js 24: [xem kết quả CI](https://github.com/Tuan-cloudd/Doan_cdtn2/actions/runs/48925791001).

Kết quả coverage của 95 test unit + frontend:

| Chỉ số | Kết quả |
|---|---:|
| Dòng lệnh | 57.54% |
| Nhánh | 78.47% |
| Hàm | 48.85% |

Coverage chỉ tính các tệp được Node test runner đưa vào; không bao gồm 13 test tích hợp MongoDB và không đại diện cho toàn bộ giao diện React/trình duyệt.

Test unit bao gồm controller, middleware, kiểm tra schema/validation model, endpoint tổng hợp dashboard, tìm kiếm/lọc tài liệu, xác thực, bộ sưu tập/báo cáo/thông báo, CORS/bảo mật/404 và tiện ích frontend.

Test tích hợp khởi chạy API qua HTTP và kết nối MongoDB tạm thời thật; dữ liệu mẫu được tạo riêng cho mỗi lần chạy rồi hủy. Các luồng được kiểm tra gồm quyền truy cập, đăng ký/đăng nhập, dashboard quản trị, tìm kiếm tiếng Việt, lọc/phân trang, chi tiết tài liệu, rating, bình luận/thông báo, yêu thích, bộ sưu tập, lịch sử tải và báo cáo.

## Đo hiệu năng tìm kiếm cục bộ

| Endpoint | Số yêu cầu | Số luồng đồng thời | Thành công | Tổng thời gian | p50 | p95 | Cao nhất |
|---|---:|---:|---:|---:|---:|---:|---:|
| Tìm kiếm `GET /api/documents?q=Nguyen&limit=10` | 100 | 20 luồng | 100/100 | 508.7 ms | 93.66 ms | 130.78 ms | 151.40 ms |

Phép đo tìm kiếm dùng API thật và MongoDB Memory Server trên 503 tài liệu dữ liệu tổng hợp (502 tài liệu khớp tên người đăng). MongoDB chỉ tồn tại tạm trong lần chạy test. p50 là độ trễ trung vị; p95 là độ trễ mà 95% yêu cầu không vượt quá. Các số liệu này **không** đại diện cho dữ liệu hay hiệu năng production, và có thể thay đổi theo máy chạy.

## Build frontend

Lệnh `cd frontend; npm run build` chạy thành công sau khi thêm dashboard biểu đồ. Vite có cảnh báo một số gói JavaScript sau khi nén lớn hơn 500 kB. `npm audit --audit-level=low` trong backend không phát hiện lỗ hổng dependency tại lần kiểm tra này.

## Chạy lại kiểm thử

Chạy backend đầy đủ (unit + model + integration):

```powershell
cd backend
npm run test:all
```

Chỉ chạy riêng từng suite backend:

```powershell
cd backend
npm test
npm run test:integration
```

Chạy test frontend:

```powershell
cd frontend
npm test
```

Chạy unit + frontend kèm báo cáo coverage từ thư mục gốc:

```powershell
node --test --experimental-test-coverage
```

`npm run test:integration` lần đầu cần tải MongoDB binary cho MongoDB Memory Server. Yêu cầu Node.js 20.19 trở lên.

Test frontend hiện bao phủ các tiện ích validation và pagination; chưa có kiểm thử tự động thao tác giao diện trên trình duyệt.
