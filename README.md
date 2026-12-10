# Tạo ảnh Pegasus

Tạo ứng dụng web hoàn chỉnh có tên là "Pegasus AI" với các tính năng sau:

1. Tính năng cốt lõi (Xử lý ảnh AI)

Trang chính (Web Interface): Cung cấp giao diện trực quan, đẹp mắt, và hoàn toàn đáp ứng (responsive design) cho thiết bị di động và máy tính để bàn.

Chỉnh sửa ảnh cơ bản (Photo Editor): Cho phép người dùng tải ảnh lên và thực hiện các thao tác chỉnh sửa cơ bản (cắt, xoay, điều chỉnh độ sáng/tương phản).

Phục hồi ảnh cũ (Old Photo Restoration): Tích hợp chức năng AI để tự động phục hồi chất lượng, màu sắc, và loại bỏ vết nứt/trầy xước trên ảnh cũ.

Thư viện xu hướng (Trend Library & Manipulation):

Cung cấp một thư viện các "trend" (mẫu, phong cách, nhân vật) đang hot.

Cho phép người dùng tải ảnh cá nhân lên để thay đổi hoặc thêm nhân vật/đối tượng theo các trend này.

Tùy chọn nhân vật: Người dùng phải có tùy chọn rõ ràng:

Giữ nguyên nhân vật gốc: Chỉ thay đổi phong cách hoặc thêm đối tượng.

Thay bằng nhân vật mới: Thay thế nhân vật trong ảnh gốc bằng nhân vật mới được tải lên (ví dụ: thay khuôn mặt).

2. Hệ thống người dùng & API

Đăng nhập/Đăng ký: Chỉ sử dụng cơ chế đăng nhập thông qua Tài khoản Google (Google Sign-In).

Quản lý hạn ngạch API (User Quota Management):

Ứng dụng phải được thiết kế để sử dụng chính API Key và hạn ngạch (quota) của người dùng đã đăng nhập (ví dụ: Google API Key hoặc API Key của các dịch vụ AI khác mà người dùng tự cấp).

Cung cấp giao diện cho người dùng nhập và lưu trữ API Key cá nhân một cách an toàn.

Tích hợp API: Sử dụng Lovable AI là mặc định, nhưng cho phép tích hợp và chuyển đổi linh hoạt sang các API xử lý ảnh/AI bên ngoài khác (ví dụ: Midjourney, Stable Diffusion, Google Gemini, OpenAI, v.v.).

3. Quản trị và Thanh toán (Admin Panel & Monetization)

Admin Panel độc lập: Cung cấp một bảng điều khiển quản trị riêng biệt, bảo mật chỉ dành cho quản trị viên.

Cấu hình API bên ngoài: Admin có thể thêm, sửa, xóa, và kích hoạt/vô hiệu hóa các cấu hình API xử lý ảnh bên ngoài (ngoài Lovable AI).

Module Quảng cáo:

Tích hợp module quảng cáo tùy biến.

Admin có thể cấu hình các thông tin chi tiết của nhà cung cấp quảng cáo (Admob, Google AdSense, hoặc các mạng quảng cáo khác) thông qua panel.

Quy tắc thuê bao: Người dùng có thuê bao tháng đang hoạt động sẽ được tắt hoàn toàn quảng cáo. Các người dùng miễn phí hoặc chưa thuê bao sẽ hiển thị quảng cáo.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://pegasus-ai-studio.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b3ffef32-669e-42b9-98be-6ac49313e2df).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
