# Translation Scripts

Scripts tự động để quản lý translations trong dự án.

## Auto-Translate Script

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
