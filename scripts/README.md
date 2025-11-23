# Translation Scripts

Scripts tự động để quản lý translations trong dự án.

## 🎯 Batch Translation Setup (RECOMMENDED)

**Script tổng hợp**: `batch-translate-setup.js` - All-in-one tool để scan, generate SQL, và replace code tự động.

### Tại sao dùng script này?

✅ **Tự động hóa hoàn toàn**: Scan → Generate SQL → Replace code trong 1 command
✅ **An toàn hơn**: Tự động thêm imports và hooks đúng vị trí
✅ **Nhanh hơn**: Xử lý hàng trăm strings trong vài giây
✅ **Thông minh hơn**: Detect ngôn ngữ và generate keys phù hợp

### Quick Start

```bash
# BƯỚC 1: Scan và tạo SQL (không sửa code)
npm run batch:scan

# BƯỚC 2: Review SQL file trong translation-output/ và execute trong Lovable Cloud

# BƯỚC 3: Tự động replace code
npm run batch:fix-only

# HOẶC: Làm tất cả cùng lúc (scan + SQL + fix)
npm run batch:fix
```

### Chi tiết các commands

#### 1. `--scan` - Scan và tạo SQL (an toàn, không sửa code)

```bash
node scripts/batch-translate-setup.js --scan
# hoặc
npm run batch:scan
```

**Output:**
- Hiển thị summary: số strings found, số files affected
- Tạo SQL file trong `translation-output/translations-{timestamp}.sql`
- Không thay đổi code

**Khi nào dùng:** Để audit và review trước khi make changes

#### 2. `--sql` - Chỉ tạo SQL (không scan lại, không sửa code)

```bash
node scripts/batch-translate-setup.js --sql
# hoặc
npm run batch:sql
```

**Dùng khi:** Đã scan rồi, chỉ cần regenerate SQL file

#### 3. `--fix` - Làm tất cả (scan + SQL + replace code)

```bash
node scripts/batch-translate-setup.js --fix
# hoặc
npm run batch:fix
```

**⚠️ CẢNH BÁO**: Command này sẽ:
1. Scan toàn bộ codebase
2. Generate SQL file
3. **TỰ ĐỘNG SỬA CODE** (thêm imports, hooks, replace strings)

**Backup code trước khi chạy:**
```bash
git add -A && git commit -m "Before batch translation"
```

#### 4. `--fix-only` - Chỉ replace code (assumes SQL đã executed)

```bash
node scripts/batch-translate-setup.js --fix-only
# hoặc
npm run batch:fix-only
```

**Workflow khuyến nghị:**
1. Chạy `--scan` để tạo SQL
2. Execute SQL trong database
3. Chạy `--fix-only` để replace code

### Workflow đề xuất (Step-by-step)

```bash
# ============================================
# CHUẨN BỊ
# ============================================

# 1. Backup code
git add -A
git commit -m "Before batch translation setup"

# 2. Đảm bảo đang ở root directory
pwd

# ============================================
# THỰC HIỆN
# ============================================

# 3. Scan và tạo SQL
npm run batch:scan

# Output mẫu:
# 📊 Found 156 hardcoded strings
# 📄 In 28 files
# ✅ SQL file generated: translation-output/translations-2024-12-01T10-30-00.sql

# 4. Review SQL file
cat translation-output/translations-*.sql | head -50

# 5. Copy SQL và execute trong Lovable Cloud
# - Mở Lovable Cloud → Database → SQL Editor  
# - Paste SQL từ file
# - Click Execute

# 6. Replace code
npm run batch:fix-only

# Output mẫu:
# 🔧 Replacing hardcoded strings...
#   Processing: pages/AdminTranslations.tsx
#   Processing: pages/Studio.tsx
#   ...
# ✅ Processed 28 files

# ============================================
# VERIFY
# ============================================

# 7. Kiểm tra changes
git diff | head -100

# 8. Test build
npm run build

# 9. Test app
npm run dev
# - Kiểm tra các trang đã fix
# - Chuyển đổi ngôn ngữ VI/EN
# - Verify tất cả text hiển thị đúng

# ============================================
# HOÀN TẤT
# ============================================

# 10a. Nếu OK → Commit
git add -A
git commit -m "Batch translate all hardcoded strings to use translation system"
git push

# 10b. Nếu có lỗi → Rollback
git reset --hard HEAD
```

### Advanced Usage

#### Xử lý file cụ thể

```bash
# Scan một file
node scripts/batch-translate-setup.js --scan --file=pages/Profile.tsx

# Fix một file
node scripts/batch-translate-setup.js --fix-only --file=pages/Profile.tsx
```

#### Xử lý theo batch nhỏ

```bash
# Batch 1: Admin pages
npm run batch:fix-only --file=pages/Admin*.tsx

# Batch 2: Components
npm run batch:fix-only --file=components/*.tsx

# Batch 3: Studio
npm run batch:fix-only --file=pages/Studio*.tsx
```

### Các thay đổi script sẽ làm

#### 1. Thêm import (nếu chưa có)

```tsx
// BEFORE
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// AFTER
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
```

#### 2. Thêm hook (nếu chưa có)

```tsx
// BEFORE
export function MyComponent() {
  const [loading, setLoading] = useState(false);

// AFTER  
export function MyComponent() {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
```

#### 3. Replace strings

```tsx
// Toast messages
toast.error("Không thể tải dữ liệu")
→ toast.error(t('page.error.khong_the_tai_du_lieu', 'Không thể tải dữ liệu'))

// Placeholders
placeholder="Nhập email"
→ placeholder={t('page.placeholder.nhap_email', 'Nhập email')}

// Button text
<Button>Lưu thay đổi</Button>
→ <Button>{t('page.button.luu_thay_doi', 'Lưu thay đổi')}</Button>

// Headings
<h1>Trang quản lý</h1>
→ <h1>{t('page.heading.trang_quan_ly', 'Trang quản lý')}</h1>
```

### Translation Keys Generated

Pattern: `{category}.{type}.{text_slug}`

**Categories:**
- Pages: `admin_translations`, `studio`, `profile`, etc.
- Components: `component`
- Common: `common`

**Types:**
- `error` - Toast error messages
- `success` - Toast success messages
- `info` - Toast info messages
- `button` - Button text
- `heading` - H1/H2/H3 text
- `placeholder` - Input placeholders
- `title` - Title attributes
- `label` - Label text

**Examples:**
- `admin_translations.error.khong_the_tai`
- `studio.success.remix_phong_cach_thanh`
- `profile.button.luu_thay_doi`
- `component.placeholder.nhap_email`

### Troubleshooting

#### ❌ Build error sau khi fix

```bash
# Xem lỗi cụ thể
npm run build

# Thường gặp: Quotes không escape đúng
# VD: toast.error(t('key', 'Don't do this'))  ❌
# Fix: toast.error(t('key', "Don't do this"))  ✅

# Rollback nếu cần
git reset --hard HEAD
```

#### ❌ Text không hiển thị

**Nguyên nhân**: Chưa execute SQL

**Fix:**
1. Kiểm tra file SQL đã được tạo: `ls translation-output/`
2. Execute SQL trong Lovable Cloud
3. Reload app: Ctrl+Shift+R

#### ❌ Translation keys sai format

**Nguyên nhân**: Script generate key không phù hợp

**Fix:** Edit function `generateTranslationKey()` trong script để customize format

---

## 🔍 Scan Hardcoded Text Script

**Script mới**: `scan-hardcoded-text.js` - Tool chuyên dụng để tìm kiếm tất cả hardcoded strings trong codebase.

### Tính năng

- ✅ Scan toàn bộ codebase (src/) tìm hardcoded strings
- ✅ Phát hiện Vietnamese & English text
- ✅ Loại trừ technical strings (CSS, paths, URLs, etc.)
- ✅ Đề xuất translation keys cho từng string
- ✅ Tạo SQL statements để add vào database
- ✅ Ưu tiên files chưa có translation import

### Sử dụng

```bash
# Chạy scan
node scripts/scan-hardcoded-text.js

# Hoặc dùng npm script
npm run scan:text
```

### Output mẫu

```
🔍 Starting hardcoded text scan...

=== HARDCODED TEXT SCAN REPORT ===

📊 Summary:
   Total hardcoded strings found: 45
   Vietnamese strings: 28
   English strings: 17
   Files with issues: 8

================================================================================

📁 src/pages/Profile.tsx
   ⚠️  Missing translation import: import { useLanguage } from "@/contexts/LanguageContext";
   ⚠️  Add: const { t } = useLanguage();
   12 hardcoded string(s) found:

   1. Line 42:
      Text: "Cập nhật thông tin"
      Language: 🇻🇳 Vietnamese
      Suggested key: profile.cap_nhat_thong_tin
      Context: <Button onClick={handleUpdate}>Cập nhật thông tin</Button>

   2. Line 58:
      Text: "Lưu thay đổi thành công!"
      Language: 🇻🇳 Vietnamese
      Suggested key: profile.luu_thay_doi_thanh_cong
      Context: toast.success("Lưu thay đổi thành công!");

📝 Suggested SQL for new translation keys:

-- From Profile.tsx:42
INSERT INTO translations (language, translation_key, translation_value, category) VALUES
('vi', 'profile.cap_nhat_thong_tin', 'Cập nhật thông tin', 'ui'),
('en', 'profile.cap_nhat_thong_tin', '[Translation needed]', 'ui')
ON CONFLICT (language, translation_key) DO UPDATE SET translation_value = EXCLUDED.translation_value;

-- From Profile.tsx:58
INSERT INTO translations (language, translation_key, translation_value, category) VALUES
('vi', 'profile.luu_thay_doi_thanh_cong', 'Lưu thay đổi thành công!', 'ui'),
('en', 'profile.luu_thay_doi_thanh_cong', '[Translation needed]', 'ui')
ON CONFLICT (language, translation_key) DO UPDATE SET translation_value = EXCLUDED.translation_value;
```

### Workflow đề xuất với scan-hardcoded-text.js

```bash
# ============================================
# BƯỚC 1: Scan để tìm hardcoded text
# ============================================
node scripts/scan-hardcoded-text.js > scan-report.txt

# Review report
cat scan-report.txt

# ============================================
# BƯỚC 2: Add translation imports (nếu thiếu)
# ============================================
# Với mỗi file báo "Missing translation import":
# 1. Thêm: import { useLanguage } from '@/contexts/LanguageContext';
# 2. Thêm: const { t } = useLanguage(); (trong component)

# ============================================
# BƯỚC 3: Copy SQL statements và execute
# ============================================
# 1. Copy phần SQL từ report
# 2. Vào Admin → Translations hoặc SQL Editor
# 3. Execute SQL để add translation keys

# ============================================
# BƯỚC 4: Replace hardcoded strings
# ============================================
# Manual: Thay từng string bằng t() function
# VD: "Lưu" → {t('page.button.luu', 'Lưu')}

# Hoặc dùng auto-translate.js (xem section dưới)
node scripts/auto-translate.js --fix

# ============================================
# BƯỚC 5: Verify
# ============================================
# Chạy scan lại để kiểm tra
node scripts/scan-hardcoded-text.js
# Nếu report sạch = Done!
```

### So sánh: scan-hardcoded-text.js vs auto-translate.js

| Feature | scan-hardcoded-text.js | auto-translate.js |
|---------|----------------------|-------------------|
| **Mục đích** | Tìm & report hardcoded text | Tự động fix code |
| **Output** | Report + SQL suggestions | Modified code files |
| **Risk** | 🟢 No risk (read-only) | 🟡 Medium (modifies code) |
| **Use when** | Audit/review codebase | Quick bulk fixes |
| **Best for** | Initial scan, quality check | Mass automation |

**Recommendation**: Dùng `scan-hardcoded-text.js` trước để audit, sau đó quyết định fix manually hoặc dùng `auto-translate.js`.

---

## 🤖 Auto-Translate Script

Script tự động quét và thay thế hardcoded text thành `t()` calls với khả năng phát hiện toàn diện.

### Tính năng mới

✨ **Phát hiện đa dạng patterns:**
- Toast messages (`toast.error()`, `toast.success()`)
- Console logs
- Placeholder text
- HTML attributes (title, label, alt, aria-label)
- **Button text** (`<Button>Text</Button>`)
- **Heading text** (`<h1>Text</h1>` đến `<h6>`)
- **Paragraph/Div/Span text** (text có ý nghĩa)

### Cài đặt

Không cần cài đặt thêm package nào. Script sử dụng Node.js built-in modules.

### Sử dụng

#### 1. Quét và hiển thị hardcoded text (không thay đổi code)

```bash
node scripts/auto-translate.js --scan
```

Kết quả sẽ hiển thị:
- Tổng số files được quét
- Files chứa hardcoded text
- Chi tiết từng hardcoded string với:
  - 🇻🇳 Vietnamese text
  - 🇬🇧 English text  
  - ❓ Unknown language
  - Translation key đề xuất
  - Số dòng trong code

#### 2. Tự động sửa code

```bash
node scripts/auto-translate.js --fix
```

Script sẽ:
- ✅ Thêm `import { useLanguage } from '@/contexts/LanguageContext'` nếu chưa có
- ✅ Thêm `const { t } = useLanguage()` trong component
- ✅ Thay thế hardcoded text bằng `t('key', 'fallback')`
- ✅ Lưu file đã sửa

**Ví dụ transformations:**

```tsx
// TRƯỚC
<Button>Lưu thay đổi</Button>
toast.error("Không thể tải dữ liệu")
<h1>Chào mừng</h1>

// SAU  
<Button>{t('component.button.luu_thay_doi', 'Lưu thay đổi')}</Button>
toast.error(t('component.error.khong_the_tai_du', 'Không thể tải dữ liệu'))
<h1>{t('component.heading.chao_mung', 'Chào mừng')}</h1>
```

#### 3. Tạo SQL statements để insert vào database

```bash
node scripts/auto-translate.js --sql
```

Script sẽ tạo file SQL trong `translation-output/translations-{timestamp}.sql`:

```sql
INSERT INTO translations (translation_key, language, translation_value, category) 
VALUES ('topup.error.khong_the_tai', 'vi', 'Không thể tải credits', 'toast') 
ON CONFLICT (translation_key, language) DO UPDATE SET translation_value = EXCLUDED.translation_value;

INSERT INTO translations (translation_key, language, translation_value, category) 
VALUES ('topup.error.cannot_load', 'en', 'Cannot load credits', 'toast') 
ON CONFLICT (translation_key, language) DO UPDATE SET translation_value = EXCLUDED.translation_value;
```

#### 4. Xử lý một file cụ thể

```bash
node scripts/auto-translate.js --scan --file=pages/TopUp.tsx
node scripts/auto-translate.js --fix --file=pages/Studio.tsx
```

### Cách hoạt động

Script sẽ quét và phát hiện:

1. **Toast messages**:
   ```tsx
   toast.error("Không thể tải dữ liệu")
   // → toast.error(t('page.error.khong_the_tai_du', 'Không thể tải dữ liệu'))
   ```

2. **Button text**:
   ```tsx
   <Button>Lưu thay đổi</Button>
   // → <Button>{t('page.button.luu_thay_doi', 'Lưu thay đổi')}</Button>
   ```

3. **Heading text**:
   ```tsx
   <h1>Trang chủ</h1>
   // → <h1>{t('page.heading.trang_chu', 'Trang chủ')}</h1>
   ```

4. **Paragraph/Text content**:
   ```tsx
   <p>Đây là đoạn văn mô tả</p>
   // → <p>{t('page.text.day_la_doan_van', 'Đây là đoạn văn mô tả')}</p>
   ```

5. **Placeholder & Attributes**:
   ```tsx
   placeholder="Nhập email"
   // → placeholder={t('page.placeholder.nhap_email', 'Nhập email')}
   
   title="Xem chi tiết"
   // → title={t('page.label.xem_chi_tiet', 'Xem chi tiết')}
   ```

### Detect ngôn ngữ

Script tự động phát hiện ngôn ngữ:
- 🇻🇳 **Vietnamese**: Có dấu tiếng Việt (à, á, ạ, ả, ã, â, ă, è, é, ẹ, ...)
- 🇬🇧 **English**: Chứa từ tiếng Anh phổ biến hoặc chỉ ký tự ASCII
- ❓ **Unknown**: Không xác định được (sẽ dùng text gốc làm fallback)

### Generate translation keys

Pattern: `{page}.{context}.{first_4_words}`

**Ví dụ:**
- `topup.error.khong_the_tai_credits` (từ TopUp page, toast error)
- `studio.button.luu_thay_doi` (từ Studio page, button text)
- `profile.heading.thong_tin_ca_nhan` (từ Profile page, heading)
- `admin.placeholder.nhap_tu_khoa` (từ Admin page, placeholder)

### Best Practices

1. **Luôn chạy `--scan` trước** để xem trước kết quả và đánh giá phạm vi
2. **Backup code trước khi `--fix`**:
   ```bash
   git add -A
   git commit -m "Before auto-translation"
   ```
3. **Xử lý từng loại một** nếu kết quả quá lớn:
   ```bash
   # Chỉ xử lý file cụ thể
   node scripts/auto-translate.js --fix --file=pages/Profile.tsx
   ```
4. **Test kỹ sau khi fix** để đảm bảo:
   - App vẫn build được
   - UI hiển thị đúng
   - Không có lỗi runtime
5. **Execute SQL sau khi fix code** để thêm translations vào database
6. **Review translation keys** - có thể cần đổi tên cho phù hợp hơn

### Limitations

⚠️ Script có một số hạn chế:

- **JSX phức tạp**: Không xử lý được JSX có nhiều children hoặc nested components
- **Template literals**: Không xử lý `${variable}` trong strings
- **Dynamic text**: Không xử lý text được tạo động từ code
- **Edge cases**: Có thể miss một số patterns đặc biệt
- **False positives**: Button/heading có thể chứa icon components

💡 **Giải pháp**: Luôn chạy `--scan` trước và review kỹ kết quả!

### Manual Review Recommended

Sau khi chạy script, cần review:

1. ✅ **Import statements**: Đã thêm đúng chưa?
2. ✅ **const { t }**: Khai báo đúng vị trí trong component?
3. ✅ **Translation keys**: Có ý nghĩa và consistent?
4. ✅ **Fallback text**: Giữ nguyên text gốc đúng không?
5. ✅ **Build success**: `npm run build` có lỗi không?
6. ✅ **Runtime**: Test app trong browser

### Workflow đề xuất

```bash
# ============================================
# BƯỚC 1: Backup code
# ============================================
git add -A
git commit -m "Before auto-translation"

# ============================================
# BƯỚC 2: Scan toàn bộ để đánh giá
# ============================================
node scripts/auto-translate.js --scan > scan-results.txt

# Review kết quả
cat scan-results.txt
# Xem có bao nhiêu files, bao nhiêu findings

# ============================================
# BƯỚC 3: Scan từng file nếu cần chi tiết hơn
# ============================================
node scripts/auto-translate.js --scan --file=pages/Profile.tsx
node scripts/auto-translate.js --scan --file=pages/TopUp.tsx

# ============================================  
# BƯỚC 4: Fix code (có thể fix từng file hoặc toàn bộ)
# ============================================

# Option A: Fix toàn bộ cùng lúc
node scripts/auto-translate.js --fix

# Option B: Fix từng file một (an toàn hơn)
node scripts/auto-translate.js --fix --file=pages/Profile.tsx
node scripts/auto-translate.js --fix --file=pages/TopUp.tsx
# ... tiếp tục với các files khác

# ============================================
# BƯỚC 5: Generate SQL
# ============================================
node scripts/auto-translate.js --sql
# File SQL được tạo trong: translation-output/translations-{timestamp}.sql

# ============================================
# BƯỚC 6: Execute SQL trong Supabase
# ============================================
# 1. Mở Lovable Cloud → Database → SQL Editor
# 2. Copy nội dung từ translation-output/translations-*.sql
# 3. Execute SQL

# ============================================
# BƯỚC 7: Test app
# ============================================
npm run build
# Kiểm tra có lỗi build không?

npm run dev
# Test app trong browser:
# - Chuyển đổi ngôn ngữ
# - Kiểm tra các trang đã fix
# - Đảm bảo text hiển thị đúng

# ============================================
# BƯỚC 8: Rollback nếu có lỗi
# ============================================
git reset --hard HEAD
# Hoặc nếu đã commit:
git revert HEAD

# ============================================
# BƯỚC 9: Commit nếu mọi thứ OK
# ============================================
git add -A
git commit -m "Auto-translate hardcoded text to use translation system"
git push
```

### Tips & Tricks

**🎯 Xử lý files lớn:**
```bash
# Scan chỉ một file cụ thể
node scripts/auto-translate.js --scan --file=pages/Admin.tsx

# Fix chỉ file đó
node scripts/auto-translate.js --fix --file=pages/Admin.tsx
```

**🔍 Debug khi script fails:**
```bash
# Xem line numbers chính xác
node scripts/auto-translate.js --scan | grep "Line"

# Test với một file nhỏ trước
node scripts/auto-translate.js --fix --file=components/Header.tsx
```

**📝 Review translation keys:**
```bash
# Generate SQL và review trước khi execute
node scripts/auto-translate.js --sql
cat translation-output/translations-*.sql | grep "INSERT"
```

**⚡ Performance:**
- Script xử lý ~100 files trong vài giây
- Nếu quá chậm, xử lý từng thư mục:
  ```bash
  node scripts/auto-translate.js --scan --file=pages/
  node scripts/auto-translate.js --scan --file=components/
  ```

## Troubleshooting

### ❌ Script báo lỗi "Cannot find module"

**Nguyên nhân**: Đang chạy script từ sai thư mục

**Giải pháp**:
```bash
# Đảm bảo đang ở root directory của project
cd /path/to/project
pwd  # Kiểm tra đường dẫn hiện tại

# Chạy lại script
node scripts/auto-translate.js --scan
```

### ❌ Code bị break sau khi fix

**Nguyên nhân**: Script có thể replace sai hoặc component có cấu trúc đặc biệt

**Giải pháp**:
```bash
# Rollback ngay lập tức
git reset --hard HEAD

# Hoặc nếu đã commit
git revert HEAD

# Review lại scan results và fix manually cho file đó
node scripts/auto-translate.js --scan --file=path/to/problematic/file.tsx
# Sau đó edit tay
```

### ❌ Translation keys trùng lặp

**Không phải vấn đề!** Script tự động handle bằng `ON CONFLICT DO UPDATE`, nên keys trùng sẽ được update chứ không lỗi.

### ❌ Text không hiển thị sau khi fix

**Nguyên nhân**: Chưa execute SQL hoặc translation chưa load

**Giải pháp**:
```bash
# 1. Kiểm tra đã execute SQL chưa
node scripts/auto-translate.js --sql
# Execute SQL trong Lovable Cloud → Database

# 2. Clear cache và reload
# Trong browser: Ctrl+Shift+R (hard reload)

# 3. Kiểm tra console có lỗi không
# F12 → Console tab
```

### ❌ Build failed với syntax error

**Nguyên nhân**: Script có thể tạo ra invalid JSX

**Các lỗi thường gặp**:
```tsx
// ❌ Sai - thiếu curly braces
<Button>t('key', 'fallback')</Button>

// ✅ Đúng
<Button>{t('key', 'fallback')}</Button>
```

**Giải pháp**:
```bash
# 1. Xem lỗi cụ thể
npm run build

# 2. Mở file có lỗi và sửa manually
# 3. Hoặc rollback và fix từng file một
git reset --hard HEAD
node scripts/auto-translate.js --fix --file=path/to/working/file.tsx
```

### ❌ Muốn customize translation key format

**Giải pháp**: Edit function `generateTranslationKey()` trong script:

```javascript
// File: scripts/auto-translate.js
function generateTranslationKey(filePath, text, context) {
  // Custom logic của bạn ở đây
  const fileName = path.basename(filePath, path.extname(filePath));
  
  // Ví dụ: Thay đổi format
  // Từ: page.error.text_here
  // Thành: ERROR_PAGE_TEXT_HERE
  
  return `YOUR_CUSTOM_FORMAT_HERE`;
}
```

### ❌ Script quá chậm hoặc timeout

**Nguyên nhân**: Quá nhiều files cần scan

**Giải pháp**:
```bash
# Xử lý từng thư mục
node scripts/auto-translate.js --scan --file=pages/
node scripts/auto-translate.js --scan --file=components/

# Hoặc loại trừ các thư mục không cần
# Edit CONFIG.ignoreDirs trong scripts/auto-translate.js
```

### ❌ False positives - Script detect sai

**Ví dụ**: Script nghĩ icon name là text cần translate

**Giải pháp**:
```bash
# Scan trước để review
node scripts/auto-translate.js --scan > results.txt

# Review kỹ results.txt
# Nếu có false positives, fix manually thay vì dùng --fix

# Hoặc ignore file đó
# Thêm vào CONFIG.ignoreFiles trong script
```

### 📞 Cần help thêm?

1. **Check scan results kỹ trước khi fix**
2. **Luôn backup code**: `git commit` trước khi chạy `--fix`
3. **Test incrementally**: Fix từng file một thay vì toàn bộ
4. **Review SQL**: Kiểm tra translation keys có hợp lý không
