# Translation Scripts

Scripts tự động để quản lý translations trong dự án.

## Auto-Translate Script

Script tự động quét và thay thế hardcoded text thành `t()` calls.

### Cài đặt

Không cần cài đặt thêm package nào. Script sử dụng Node.js built-in modules.

### Sử dụng

#### 1. Quét và hiển thị hardcoded text (không thay đổi code)

```bash
node scripts/auto-translate.js --scan
```

Kết quả:
```
🔍 Auto-Translation Script Starting...

📊 Scan Results:
   Total files scanned: 89
   Files with hardcoded text: 22
   Total hardcoded strings found: 117

📋 Detailed Findings:

📄 pages/TopUp.tsx (5 findings)
   🇻🇳 Line 167: [toast] "Loading..."
      → Key: topup.loading
   🇻🇳 Line 232: [toast] "Không thể tải credits"
      → Key: topup.error.khong_the_tai
```

#### 2. Tự động sửa code

```bash
node scripts/auto-translate.js --fix
```

Script sẽ:
- ✅ Thêm `import { useLanguage } from '@/contexts/LanguageContext'` nếu chưa có
- ✅ Thêm `const { t } = useLanguage()` trong component
- ✅ Thay thế hardcoded text bằng `t('key', 'fallback')`
- ✅ Lưu file đã sửa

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

Script sẽ:

1. **Quét các patterns**:
   - Toast messages: `toast.error("text")`, `toast.success("text")`
   - Console logs: `console.error("text")`
   - Placeholder: `placeholder="text"`
   - Attributes: `title="text"`, `label="text"`

2. **Detect ngôn ngữ**:
   - 🇻🇳 Vietnamese: Có dấu tiếng Việt
   - 🇬🇧 English: Chứa từ tiếng Anh phổ biến
   - ❓ Unknown: Không xác định được

3. **Generate translation keys** theo pattern:
   ```
   {page}.{context}.{first_4_words}
   ```
   
   Ví dụ:
   - `topup.error.khong_the_tai_credits`
   - `studio.success.anh_nhan_vat_da`
   - `admin.toast.error.cannot_load_list`

4. **Thay thế code**:
   ```tsx
   // Before
   toast.error("Không thể tải danh sách");
   
   // After
   import { useLanguage } from '@/contexts/LanguageContext';
   
   function Component() {
     const { t } = useLanguage();
     
     // ...
     toast.error(t('admin.error.khong_the_tai_danh', 'Không thể tải danh sách'));
   }
   ```

### Best Practices

1. **Luôn chạy `--scan` trước** để xem trước kết quả
2. **Test kỹ sau khi `--fix`** để đảm bảo code vẫn hoạt động
3. **Commit code trước khi chạy `--fix`** để dễ rollback nếu cần
4. **Chạy `--sql` và execute SQL** để thêm translations vào database
5. **Review lại các translation keys** có thể cần đổi tên cho phù hợp hơn

### Limitations

Script có một số hạn chế:

- ⚠️ Không xử lý JSX text phức tạp (cần manual)
- ⚠️ Không xử lý template literals `${}` 
- ⚠️ Có thể miss một số edge cases
- ⚠️ Translation keys được tạo tự động có thể cần điều chỉnh

### Manual Review Recommended

Sau khi chạy script, nên review:

1. ✅ Import statements đã đúng chưa
2. ✅ `const { t }` được khai báo đúng vị trí chưa
3. ✅ Translation keys có ý nghĩa chưa
4. ✅ Fallback text có đúng không
5. ✅ Build có thành công không

### Workflow đề xuất

```bash
# 1. Backup code
git add -A
git commit -m "Before auto-translation"

# 2. Scan để xem
node scripts/auto-translate.js --scan > scan-results.txt

# 3. Review scan results
cat scan-results.txt

# 4. Fix code
node scripts/auto-translate.js --fix

# 5. Generate SQL
node scripts/auto-translate.js --sql

# 6. Execute SQL trong Supabase
# Copy nội dung từ translation-output/translations-*.sql

# 7. Test app
npm run dev

# 8. Nếu có lỗi, rollback
git reset --hard HEAD

# 9. Nếu OK, commit
git add -A
git commit -m "Auto-translate hardcoded text"
```

## Troubleshooting

### Script báo lỗi "Cannot find module"
```bash
# Đảm bảo đang ở root directory
cd /path/to/project
node scripts/auto-translate.js --scan
```

### Code bị break sau khi fix
```bash
# Rollback
git reset --hard HEAD

# Review lại scan results và fix manually
```

### Translation keys trùng lặp
Script tự động handle bằng `ON CONFLICT DO UPDATE`, nên không vấn đề.

### Muốn customize translation key format
Edit function `generateTranslationKey()` trong script.
