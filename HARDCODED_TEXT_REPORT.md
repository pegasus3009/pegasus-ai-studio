# Báo cáo Hardcoded Text Chưa Được Dịch

## Tổng quan
Quét toàn bộ ứng dụng vào ngày 2025-11-19, phát hiện các hardcoded text chưa được dịch tại các trang sau:

---

## 1. TopUp.tsx (src/pages/TopUp.tsx)

### Line 167
```tsx
<p className="text-muted-foreground">Loading...</p>
```
**Cần thêm**: `t('common.loading', 'Đang tải...')`

---

## 2. Studio.tsx (src/pages/Studio.tsx)

### Line 254-257 - Style presets hardcoded
```tsx
{
  id: "van-gogh",
  name: "Van Gogh",
  description: "Starry night impressionist style",
  imageUrl: "..."
},
```
**Cần dịch**: Tất cả `name` và `description` của 8 style presets

### Line 305
```tsx
toast.error("Please sign in to use the AI Editor");
```
**Cần thay**: `t('studio.error.signin_required', 'Vui lòng đăng nhập để sử dụng AI Editor')`

### Line 409-410
```tsx
const errorMsg = data?.error || error?.message || "Phân tích thất bại";
```
**Cần thay**: `t('studio.error.analysis_failed', 'Phân tích thất bại')`

### Line 419
```tsx
toast.success("Đã phân tích ảnh thành công! AI đã đề xuất cách tăng cường chất lượng.");
```
**Cần thay**: `t('studio.success.analysis_complete', 'Đã phân tích ảnh thành công! AI đã đề xuất cách tăng cường chất lượng.')`

### Line 423
```tsx
const msg = error?.message || "Không thể phân tích ảnh";
```
**Cần thay**: `t('studio.error.cannot_analyze', 'Không thể phân tích ảnh')`

### Line 427
```tsx
toast.error(`${msg}. Bạn vẫn có thể nhập mô tả thủ công.`);
```
**Cần thay**: `t('studio.error.analysis_failed_manual', '{msg}. Bạn vẫn có thể nhập mô tả thủ công.')`

### Line 443
```tsx
toast.success("Ảnh nhân vật đã được tải lên!");
```
**Cần thay**: `t('studio.success.person_uploaded', 'Ảnh nhân vật đã được tải lên!')`

### Line 454
```tsx
toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
```
**Cần thay**: `t('studio.error.invalid_format', 'Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.')`

### Line 470
```tsx
toast.success("Ảnh gốc đã được tải lên!");
```
**Cần thay**: `t('studio.success.base_uploaded', 'Ảnh gốc đã được tải lên!')`

### Line 473
```tsx
toast.error("Không thể xử lý ảnh. Vui lòng thử lại.");
```
**Cần thay**: `t('studio.error.cannot_process', 'Không thể xử lý ảnh. Vui lòng thử lại.')`

### Line 483, 499, 502
Tương tự các lỗi upload ảnh tham chiếu

---

## 3. AdminCreativeStyles.tsx (src/pages/AdminCreativeStyles.tsx)

### Line 100
```tsx
toast.error("Không thể tải danh sách phong cách");
```

### Line 125
```tsx
toast.error("Không thể phê duyệt");
```

### Line 150
```tsx
toast.error("Không thể từ chối");
```

### Line 169
```tsx
toast.error("Không thể cập nhật");
```

### Line 190
```tsx
toast.error("Không thể xóa");
```

### Line 216, 241
```tsx
toast.error("Vui lòng chọn ít nhất 1 phong cách");
```

### Line 233
```tsx
toast.error("Không thể phê duyệt hàng loạt");
```

### Line 258
```tsx
toast.error("Không thể từ chối hàng loạt");
```

### Line 341
```tsx
toast.error("Không thể xóa hàng loạt");
```

**Cần thay tất cả bằng**: `t('admin.creative_styles.error.*', 'fallback')`

---

## 4. AdminImageHistory.tsx (src/pages/AdminImageHistory.tsx)

### Line 67
```tsx
toast.error("Không thể tải danh sách người dùng");
```

### Line 114
```tsx
toast.error("Không thể tải lịch sử ảnh");
```

### Line 152
```tsx
toast.error("Không thể tải ảnh");
```

---

## 5. AdminPaymentConfig.tsx (src/pages/AdminPaymentConfig.tsx)

### Line 57
```tsx
toast.error("Không thể tải cấu hình");
```

### Line 180
```tsx
toast.error("Vui lòng cấu hình đầy đủ thông tin ngân hàng");
```

### Line 208
```tsx
toast.error(data.message || "Không thể kết nối API");
```

---

## 6. AdminTranslations.tsx (src/pages/AdminTranslations.tsx)

### Line 80
```tsx
toast.error("Không thể tải translations");
```

### Line 94
```tsx
toast.error("Không thể tải dynamic translations");
```

### Line 216
```tsx
toast.error("Không thể dịch phong cách sáng tạo");
```

### Line 256
```tsx
toast.error("Không thể dịch trends");
```

### Line 265
```tsx
toast.error("Vui lòng điền đầy đủ thông tin");
```

### Line 279
```tsx
toast.error("Không thể thêm/cập nhật translation");
```

---

## 7. AdminTrends.tsx (src/pages/AdminTrends.tsx)

Nhiều toast messages hardcoded như:
- "Không thể tải trends"
- "Vui lòng điền đầy đủ thông tin"
- "Không thể upload ảnh"
- "Không thể tạo trend"
- "Không thể cập nhật"
- "Không thể xóa"

---

## 8. AdminNavigationSettings.tsx (src/pages/AdminNavigationSettings.tsx)

### Line 46
```tsx
toast.error("Không thể tải cấu hình menu");
```

---

## 9. AdminNowPayments.tsx (src/pages/AdminNowPayments.tsx)

### Line 36
```tsx
toast.error("Please enter API key first");
```

### Line 75
```tsx
toast.info("Please update secrets in project settings");
```

---

## 10. Các trang Admin khác

Nhiều trang admin có các console.error và toast messages chưa dịch:
- AdminDomain.tsx
- AdminPayOSTransactions.tsx
- AdminPayments.tsx
- AdminUsers.tsx
- AdminRevenue.tsx

---

## Khuyến nghị

### 1. Ưu tiên cao (User-facing)
- ✅ **TopUp.tsx**: "Loading..." message
- ✅ **Studio.tsx**: Tất cả error/success messages
- ✅ **Studio.tsx**: Style preset names & descriptions

### 2. Ưu tiên trung bình (Admin-facing)
- 🔶 Tất cả admin pages error messages
- 🔶 Console.error messages (có thể để tiếng Anh)

### 3. Cách sửa nhanh
Tạo các translation keys theo pattern:
```
{page}.error.{action}
{page}.success.{action}
```

Ví dụ:
```typescript
// Thay vì:
toast.error("Không thể tải danh sách phong cách");

// Dùng:
toast.error(t('admin.creative_styles.error.load_failed', 'Không thể tải danh sách phong cách'));
```

### 4. Script tự động
Có thể viết script để quét và thay thế tất cả hardcoded Vietnamese/English text thành t() calls.

---

## Tổng kết số liệu
- **Tổng số files có hardcoded text**: ~22 files
- **Tổng số hardcoded messages**: ~117 instances
- **Pages cần sửa gấp**: TopUp, Studio (user-facing)
- **Pages có thể sửa sau**: Admin pages (admin-facing)

## Các file đã được dịch tốt ✅
- History.tsx
- Profile.tsx
- Contact.tsx
- FAQ.tsx
- Referral.tsx
- TermsOfService.tsx
- PrivacyPolicy.tsx
