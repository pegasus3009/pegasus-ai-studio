# 🚀 Quick Start: Batch Translation Setup

## TL;DR - Fastest Way

```bash
# 1. Backup
git add -A && git commit -m "Before translation"

# 2. Scan và tạo SQL
npm run batch:scan

# 3. Execute SQL trong Lovable Cloud → Database

# 4. Replace code
npm run batch:fix-only

# 5. Test
npm run dev
```

---

## Step-by-Step (5 phút)

### 1️⃣ Backup Code (10 giây)

```bash
git add -A
git commit -m "Before batch translation setup"
```

### 2️⃣ Scan Codebase (20 giây)

```bash
npm run batch:scan
```

**Kết quả:**
```
🚀 Batch Translation Setup Tool

📁 Scanning directory: /project/src

📊 Found 156 hardcoded strings

📄 In 28 files

✅ SQL file generated: translation-output/translations-2024-12-01T10-30-00.sql
```

### 3️⃣ Execute SQL (1 phút)

**Cách 1: Copy-Paste (Khuyến nghị)**

```bash
# Xem SQL file
cat translation-output/translations-*.sql
```

1. Copy toàn bộ nội dung SQL
2. Mở Lovable Chat
3. Gửi message: "Execute SQL này vào database: [paste SQL]"
4. AI sẽ execute giúp bạn

**Cách 2: Manual trong Lovable Cloud**

1. Click "Cloud" tab → Database → SQL Editor
2. Paste SQL từ file
3. Click "Execute"

### 4️⃣ Replace Code (30 giây)

```bash
npm run batch:fix-only
```

**Kết quả:**
```
🔧 Replacing hardcoded strings...

  Processing: pages/AdminTranslations.tsx
  Processing: pages/Studio.tsx
  Processing: components/CreateCreativeStyleDialog.tsx
  ...

✅ Processed 28 files
```

### 5️⃣ Verify (2 phút)

```bash
# Test build
npm run build

# Nếu build OK → test app
npm run dev
```

**Kiểm tra trong browser:**
- ✅ Chuyển ngôn ngữ VI ↔ EN
- ✅ Toast messages hiển thị đúng
- ✅ Buttons, headings, placeholders OK
- ✅ Không có lỗi console

### 6️⃣ Commit (10 giây)

```bash
git add -A
git commit -m "Batch translate hardcoded strings"
git push
```

---

## Nếu Có Lỗi

### ❌ Build failed

```bash
# Xem lỗi
npm run build

# Rollback
git reset --hard HEAD

# Fix manually hoặc xử lý từng file
npm run batch:fix-only --file=pages/Profile.tsx
```

### ❌ Text không hiển thị

**Nguyên nhân:** Chưa execute SQL

**Fix:**
1. Check SQL file có tồn tại: `ls translation-output/`
2. Execute SQL lại
3. Clear browser cache: Ctrl+Shift+R

### ❌ Muốn rollback

```bash
# Trước khi commit
git reset --hard HEAD

# Sau khi commit
git revert HEAD
```

---

## Advanced: Xử lý Từng File

Nếu muốn kiểm soát tốt hơn, xử lý từng file:

```bash
# 1. Scan toàn bộ trước
npm run batch:scan

# 2. Execute SQL (một lần cho tất cả)

# 3. Fix từng file
npm run batch:fix-only --file=pages/AdminTranslations.tsx
npm run batch:fix-only --file=pages/Studio.tsx
# Test sau mỗi file

# 4. Commit incrementally
git add src/pages/AdminTranslations.tsx
git commit -m "Translate AdminTranslations"

git add src/pages/Studio.tsx  
git commit -m "Translate Studio"
```

---

## So Sánh Scripts

| Script | Use Case | Risk | Speed |
|--------|----------|------|-------|
| **batch-translate-setup.js** | 🎯 Batch processing, toàn bộ project | 🟡 Medium | ⚡ Fast |
| scan-hardcoded-text.js | 🔍 Audit/review only | 🟢 No risk | ⚡ Fast |
| auto-translate.js | 🛠️ Granular control, custom patterns | 🟠 Higher | 🐌 Slower |

**Khuyến nghị**: 
- Dùng **batch-translate-setup.js** cho bulk processing
- Dùng **scan-hardcoded-text.js** để audit định kỳ
- Dùng **auto-translate.js** cho edge cases đặc biệt

---

## Checklist Trước Khi Chạy

- [ ] Đã backup code (`git commit`)
- [ ] Đã review scan results
- [ ] Đã chuẩn bị execute SQL
- [ ] Đã test plan (test gì sau khi fix?)
- [ ] Đã có rollback plan nếu fail

## Checklist Sau Khi Chạy

- [ ] Build thành công (`npm run build`)
- [ ] App chạy được (`npm run dev`)
- [ ] Text hiển thị đúng (VI & EN)
- [ ] Toast messages hoạt động
- [ ] Không có console errors
- [ ] Đã commit code

---

## FAQ

**Q: Có mất data không?**
A: Không. Script chỉ sửa code files, không touch database data.

**Q: Có thể undo không?**
A: Có. Dùng `git reset --hard HEAD` để rollback.

**Q: Mất bao lâu?**
A: ~5 phút cho toàn bộ project (scan + SQL + fix + test).

**Q: Có phải chạy lại sau mỗi lần thêm code mới?**
A: Có. Chạy định kỳ để ensure codebase 100% bilingual.

**Q: Script có sửa file nào tự động?**
A: Tất cả .tsx/.ts files trong src/. Không touch node_modules, dist, build.

**Q: Nếu không muốn tự động sửa code?**
A: Dùng `npm run batch:scan` (chỉ scan + SQL), sau đó fix manually.
