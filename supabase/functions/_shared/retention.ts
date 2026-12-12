// Tự xoá ảnh người dùng sau 30 ngày (Privacy: "automatically deleted after 30 days").
// - Tệp ảnh đầu vào trong bucket style-images/ai-inputs/<user>/ (Storage API — SQL không được xoá trực tiếp storage.objects)
// - Bản ghi processed_images, ai_generated_images (hàm SQL cleanup_old_processed_images, cũng chạy bằng pg_cron hằng ngày)
// Chạy tối đa 1 lần/ngày, kích hoạt nền từ process-image để không cần lưu khoá bí mật trong cron.
// deno-lint-ignore-file no-explicit-any

export const RETENTION_DAYS = 30;
const BUCKET = 'style-images';
const PREFIX = 'ai-inputs';
const SETTING_KEY = 'image_retention_last_run';

export async function runRetentionIfDue(admin: any): Promise<void> {
  try {
    const now = Date.now();
    const { data: s } = await admin.from('system_settings').select('setting_value').eq('setting_key', SETTING_KEY).maybeSingle();
    const last = Number((s?.setting_value as any)?.at ?? 0);
    if (now - last < 23 * 3600 * 1000) return;
    // Ghi mốc trước để các yêu cầu song song không chạy trùng
    await admin.from('system_settings').upsert({ setting_key: SETTING_KEY, setting_value: { at: now } }, { onConflict: 'setting_key' });

    const cutoff = now - RETENTION_DAYS * 24 * 3600 * 1000;
    let removed = 0;
    const { data: folders } = await admin.storage.from(BUCKET).list(PREFIX, { limit: 1000 });
    for (const f of folders ?? []) {
      if (!f?.name || f.id) continue; // thư mục người dùng (thư mục không có id)
      // Danh sách sắp xếp cũ → mới: xoá các tệp quá hạn, lặp lại khi cả trang đều quá hạn
      for (let round = 0; round < 50; round++) {
        const { data: files } = await admin.storage.from(BUCKET).list(`${PREFIX}/${f.name}`, { limit: 1000, sortBy: { column: 'created_at', order: 'asc' } });
        if (!files?.length) break;
        const old = files.filter((x: any) => x.id && x.created_at && Date.parse(x.created_at) < cutoff).map((x: any) => `${PREFIX}/${f.name}/${x.name}`);
        if (old.length) {
          await admin.storage.from(BUCKET).remove(old);
          removed += old.length;
        }
        if (old.length < files.length || files.length < 1000) break;
      }
    }
    await admin.rpc('cleanup_old_processed_images');
    console.log(`[retention] removed ${removed} files older than ${RETENTION_DAYS} days`);
  } catch (e) {
    console.error('[retention] failed', e);
  }
}
