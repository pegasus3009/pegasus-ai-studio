-- Add translations for restoration prompt notes feature
INSERT INTO translations (translation_key, language, translation_value, category) VALUES
('restoration.prompt_notes.label', 'en', 'Additional Instructions', 'ui'),
('restoration.prompt_notes.label', 'vi', 'Ghi chú thêm', 'ui'),
('restoration.prompt_notes.placeholder', 'en', 'E.g., "characters are Vietnamese people", "age 60-65", "1960s era clothing"...', 'ui'),
('restoration.prompt_notes.placeholder', 'vi', 'VD: "các nhân vật là người Việt Nam", "độ tuổi 60-65", "trang phục thập niên 1960"...', 'ui'),
('restoration.prompt_notes.hint', 'en', 'Optional: Add specific details to help AI restore your photo more accurately', 'ui'),
('restoration.prompt_notes.hint', 'vi', 'Tùy chọn: Thêm chi tiết cụ thể để AI phục hồi ảnh chính xác hơn', 'ui')
ON CONFLICT (translation_key, language) DO UPDATE 
SET translation_value = EXCLUDED.translation_value, updated_at = now();