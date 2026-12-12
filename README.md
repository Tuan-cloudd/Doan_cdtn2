# StudyShare — Hệ thống Web Tìm kiếm và Chia sẻ Tài liệu Học tập

Ứng dụng Client–Server gồm React/Vite, Express REST API và MongoDB/Mongoose. Nội dung dữ liệu và tệp tải lên được lưu trong MongoDB; tệp dùng GridFS để mọi máy chủ kết nối cùng database đều phục vụ được. `backend/uploads/` (có thể đổi bằng `UPLOAD_DIR`) chỉ còn dùng để đọc/chuyển các tệp cũ. Tài liệu mới ở trạng thái chờ duyệt và chỉ tài liệu đã duyệt mới được tìm kiếm, xem trước hoặc tải xuống.

## Chức năng hiện có

### Chức năng MVP bổ sung

- Thông báo khi tài liệu được duyệt/từ chối hoặc nhận bình luận mới.
- Báo cáo tài liệu vi phạm và trang xử lý báo cáo cho Admin.
- Tạo bộ sưu tập tài liệu và thêm/bỏ tài liệu trong trang chi tiết.
- Lịch sử tải tài liệu trong hồ sơ người dùng.
- Upload phiên bản mới của tài liệu đã duyệt kèm ghi chú thay đổi.
- Quên mật khẩu qua email/SMTP, đặt lại bằng token hết hạn sau 30 phút.

Chi tiết thiết kế, luồng nghiệp vụ, collection mới và API mới được mô tả trong [thiet_ke.md](./thiet_ke.md).

- Đăng ký/đăng nhập JWT, mật khẩu bcrypt, vai trò `user` và `admin`.
- Hồ sơ cá nhân, đổi mật khẩu, xem trạng thái các tài liệu đã tải lên và danh sách yêu thích.
- Tìm kiếm toàn văn, lọc khoa/ngành/môn/loại, sắp xếp mới nhất/phổ biến/đánh giá cao và phân trang.
- Tải PDF/DOCX/PPTX (mặc định tối đa 20 MB), thông tin/từ khóa, hàng chờ duyệt; xem trước PDF/DOCX/PPTX và tải xuống tài liệu.
- Đánh giá 1–5 sao, bình luận và lưu/bỏ lưu yêu thích.
- Admin: dashboard thống kê người dùng, tài liệu, lượt tải và điểm đánh giá; biểu đồ hoạt động theo tháng, trạng thái duyệt, cơ cấu tài khoản và nhóm môn học; duyệt/từ chối/xóa tài liệu, quản lý người dùng, danh mục, bình luận và báo cáo.
- Rate limit API, Helmet, CORS, kiểm tra đầu vào cơ bản, xử lý lỗi tập trung và cấu hình qua biến môi trường.

## Cấu trúc thư mục

```text
backend/
  src/
    config/          Kết nối MongoDB
    controllers/     Xử lý API và nghiệp vụ
    middleware/      JWT, phân quyền, upload và lỗi
    models/          User, Document, Category, Subject, Comment, Rating, Favorite, Download
    routes/          REST endpoints
    scripts/         Chuyển tệp cũ lên GridFS
    seeds/            Tạo admin và dữ liệu danh mục mẫu
    services/        Nghiệp vụ tài liệu và lưu tệp
    utils/            Hàm dùng chung
  uploads/            Tệp cũ cần chuyển lên GridFS
frontend/
  src/
    components/       Layout, thẻ tài liệu và lưới
    context/          Trạng thái đăng nhập
    pages/            Trang chủ, tìm kiếm, chi tiết, đăng nhập, tải lên, hồ sơ, yêu thích, admin
    services/         Axios API client
```

## MongoDB collections

| Collection | Dữ liệu chính |
|---|---|
| `users` | Họ tên, email duy nhất, `passwordHash`, vai trò, hồ sơ, trạng thái tài khoản |
| `documents` | Metadata/tệp, người đăng, khoa/ngành/môn/loại, từ khóa, trạng thái duyệt, lượt tải và rating tổng hợp |
| `categories` | Danh mục khoa, ngành và loại tài liệu |
| `subjects` | Môn học, khoa/ngành tùy chọn và mô tả |
| `comments` | Bình luận gắn tài liệu và người dùng |
| `ratings` | Mỗi người dùng một đánh giá cho một tài liệu (unique index) |
| `favorites` | Tài liệu yêu thích của người dùng (unique index) |
| `downloads` | Lịch sử tải, có thể không gắn user với khách |

`Document` sử dụng text index cho tiêu đề, mô tả, từ khóa, môn học; rating và favorites có unique compound index.
Nội dung tệp nằm trong GridFS bucket `documentFiles` (`documentFiles.files` và `documentFiles.chunks`); `Document.storedName` giữ ID của tệp trong bucket.

## Cài đặt và chạy trong Visual Studio Code

Yêu cầu: Node.js 20.19+, npm và MongoDB đang chạy (local hoặc MongoDB Atlas). Test tích hợp tự tạo MongoDB tạm và không dùng database ứng dụng.

1. Mở thư mục gốc trong VS Code.
2. Tạo file môi trường:
   - Sao chép `backend/.env.example` thành `backend/.env`.
   - Sao chép `frontend/.env.example` thành `frontend/.env`.
   - Đặt `MONGODB_URI`, `JWT_SECRET` ngẫu nhiên đủ mạnh, `ADMIN_EMAIL` và `ADMIN_PASSWORD` riêng tư. Không dùng mật khẩu mặc định ở môi trường triển khai.
3. Trong terminal thứ nhất:

   ```powershell
   cd backend
   npm install
   npm run seed
   npm run dev
   ```

   API chạy tại `http://localhost:5000`; health check tại `http://localhost:5000/api/health`.
4. Trong terminal thứ hai:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Mở URL Vite hiển thị (mặc định `http://localhost:5173`). Đăng nhập bằng email/mật khẩu admin đã cấu hình để quản trị; tạo tài khoản thường ngay tại giao diện.
5. Giai đoạn kiểm thử đề xuất: (1) `/api/health` và kết nối MongoDB; (2) đăng ký/đăng nhập; (3) upload tài liệu, duyệt bằng Admin; (4) tìm kiếm, xem trước/tải file, đánh giá/bình luận/yêu thích; (5) quản lý danh mục và người dùng.

## Kiểm thử tự động

Chạy backend đầy đủ (unit + model + integration) và frontend:

```powershell
cd backend
npm run test:all

cd ..\frontend
npm test
```

Chỉ chạy test backend nhanh bằng `npm test`, hoặc chỉ chạy tích hợp MongoDB bằng `npm run test:integration`.

Backend dùng `mongodb-memory-server` để khởi động MongoDB tạm cho integration test. Lần đầu chạy có thể tải MongoDB binary; không cần trỏ test tới MongoDB production.

Chạy toàn bộ test kèm báo cáo coverage từ thư mục gốc:

```powershell
node --test --experimental-test-coverage
```

`npm run test:integration` khởi chạy MongoDB tạm bằng MongoDB Memory Server, tạo dữ liệu mẫu rồi gọi API thật qua HTTP; database tạm sẽ bị hủy khi kết thúc. Bộ này kiểm tra luồng đăng nhập, tìm kiếm/lọc/phân trang, đánh giá, bình luận, yêu thích, bộ sưu tập và báo cáo; đồng thời đo 100 yêu cầu tìm kiếm trên dữ liệu tổng hợp.

Các test controller trong `npm test` vẫn dùng mock để kiểm tra nhanh từng nhánh nghiệp vụ. Lệnh coverage ở thư mục gốc chạy các test mặc định; chạy `npm run test:integration` riêng để lấy kết quả kiểm thử database thật. Các benchmark cục bộ không đại diện cho hiệu năng production hoặc dữ liệu thực tế.

Để chuyển các tệp cũ từ máy đang lưu chúng lên GridFS, chạy một lần trên máy đó:

```powershell
cd backend
npm run migrate:files
```

Lệnh giữ nguyên tài liệu và chỉ cập nhật nơi lưu tệp; các tệp cũ không còn trên máy sẽ được báo là thiếu và cần tải lên lại. Muốn tăng giới hạn tệp, cập nhật `MAX_FILE_SIZE_MB`. Sao lưu cả MongoDB database (bao gồm các bucket GridFS) và thư mục `backend/uploads/` cho đến khi hoàn tất chuyển đổi.
Các máy chủ API cần dùng cùng `MONGODB_URI` để chia sẻ tài liệu và tệp GridFS.

## Triển khai frontend trên Vercel

StudyShare là dự án gồm frontend và backend riêng. Vercel nên phục vụ frontend tĩnh; backend Express cần được chạy như một dịch vụ API riêng có kết nối MongoDB. Nếu triển khai Vercel với Root Directory trỏ vào `backend`, trang chủ sẽ gọi API và nhận lỗi `Không tìm thấy API: GET /` — đây là phản hồi 404 của backend, không phải lỗi biên dịch frontend.

1. Tạo hoặc chỉnh sửa Vercel Project để **Root Directory** là `frontend`.
2. Chọn Vite làm framework preset; dùng build command `npm run build` và output directory `dist`.
3. Trong **Environment Variables**, đặt `VITE_API_URL` thành URL API backend, bao gồm tiền tố `/api`, ví dụ `https://<api-domain>/api`. Biến này được nhúng vào frontend lúc build; sau khi thay đổi cần redeploy.
4. Triển khai backend riêng (ví dụ trên Render, Railway hoặc dịch vụ Node.js tương đương), rồi cấu hình ở backend tối thiểu `MONGODB_URI`, `JWT_SECRET` và `CLIENT_URL` bằng origin production của site Vercel, ví dụ `https://<project>.vercel.app`. Nếu cần cho phép thêm origin (như preview deployment), điền danh sách origin cách nhau bằng dấu phẩy vào `CORS_ORIGINS`. Cấu hình SMTP nếu cần gửi email đặt lại mật khẩu.
5. Kiểm tra `https://<api-domain>/api/health` trả về trạng thái `ok`, rồi mở domain Vercel và thử đăng nhập/tìm kiếm.

Tệp `frontend/vercel.json` cấu hình fallback cho React Router để các URL con như `/search` hoặc `/documents/<id>` tiếp tục được frontend xử lý khi tải lại trang. Không đặt `VITE_API_URL` thành domain Vercel của frontend trừ khi API thực sự được triển khai tại cùng origin.

## REST API

Tất cả endpoint có tiền tố `/api`. Endpoint bảo vệ yêu cầu `Authorization: Bearer <JWT>`. Tệp không được phục vụ trực tiếp từ thư mục lưu trữ: tải/xem đi qua endpoint kiểm tra trạng thái duyệt.

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/health` | Khách | Kiểm tra API |
| POST | `/auth/register` | Khách | Tạo tài khoản user |
| POST | `/auth/login` | Khách | Đăng nhập, nhận JWT |
| GET | `/auth/me` | User | Lấy tài khoản hiện tại |
| GET | `/documents?q=&faculty=&major=&subject=&type=&sort=&page=` | Khách | Tìm kiếm/phân trang tài liệu đã duyệt |
| POST | `/documents` | User | Multipart upload (`file`, metadata), tạo hàng chờ |
| GET | `/documents/:id` | Khách | Chi tiết, bình luận, rating và trạng thái yêu thích nếu đăng nhập |
| GET | `/documents/:id/file` | Khách | Xem file đã duyệt (PDF inline) |
| GET | `/documents/:id/download` | Khách | Ghi nhận và tải file đã duyệt |
| POST | `/documents/:id/comments` | User | Thêm bình luận |
| PUT | `/documents/:id/rating` | User | Tạo/cập nhật rating 1–5 |
| POST | `/documents/:id/favorite` | User | Bật/tắt yêu thích |
| GET | `/categories` | Khách | Danh mục khoa/ngành/môn/loại |
| POST, DELETE | `/categories`, `/categories/:id` | Admin | Quản lý danh mục |
| PUT | `/users/profile` | User | Cập nhật tên và giới thiệu |
| PUT | `/users/password` | User | Đổi mật khẩu |
| GET | `/users/documents` | User | Tài liệu do user đăng tải |
| GET | `/users/favorites` | User | Danh sách yêu thích |
| GET | `/admin/dashboard?months=6` | Admin | Thống kê, chuỗi dữ liệu biểu đồ 6/12/24 tháng, tài liệu phổ biến/mới |
| GET | `/admin/users` | Admin | Danh sách người dùng |
| PATCH | `/admin/users/:id/status` | Admin | Khóa/mở khóa user |
| GET | `/admin/documents/pending` | Admin | Hàng chờ kiểm duyệt |
| PATCH | `/admin/documents/:id/moderate` | Admin | Duyệt/từ chối tài liệu |
| DELETE | `/admin/documents/:id` | Admin | Xóa tài liệu và dữ liệu liên quan |
| GET | `/admin/comments` | Admin | Danh sách bình luận |
| DELETE | `/admin/comments/:commentId` | Admin | Xóa bình luận |

## Lưu ý triển khai

- Không commit `.env`, JWT secret, hoặc mật khẩu; tắt/tạo lại thông tin admin mẫu trước khi public.
- Chạy HTTPS, CORS theo đúng domain, và cân nhắc xác minh nội dung thực tế của tệp, antivirus, object storage riêng tư, backup và logging/monitoring khi production.
- `npm run seed` tạo admin nếu chưa tồn tại hoặc nâng vai trò của tài khoản trùng `ADMIN_EMAIL` lên admin và mở khóa tài khoản đó. Lệnh không ghi đè mật khẩu của tài khoản đã tồn tại; dùng mật khẩu hiện tại của tài khoản để đăng nhập.
