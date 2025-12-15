import { supabase } from "@/integrations/supabase/client";

/**
 * Upload base64 image to Supabase storage and return public URL
 * This helps avoid storing large base64 strings in state/database
 */
export async function uploadBase64ToStorage(
  base64Data: string,
  bucketName: string = 'generated-images',
  folder: string = 'collections'
): Promise<string | null> {
  try {
    // Check if it's a base64 data URL
    if (!base64Data.startsWith('data:image')) {
      // Already a URL, return as-is
      return base64Data;
    }

    // Extract the base64 content and mime type
    const matches = base64Data.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!matches) {
      console.error('Invalid base64 image format');
      return base64Data; // Return original if can't parse
    }

    const [, extension, base64Content] = matches;
    
    // Convert base64 to Uint8Array
    const binaryString = atob(base64Content);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // Generate unique filename
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 8);
    const fileName = `${folder}/${timestamp}-${randomId}.${extension}`;

    // Upload to Supabase storage
    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(fileName, bytes, {
        contentType: `image/${extension}`,
        cacheControl: '3600',
        upsert: false
      });

    if (error) {
      console.error('Storage upload error:', error);
      // If bucket doesn't exist or other error, return original base64
      return base64Data;
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(data.path);

    console.log('Successfully uploaded base64 to storage:', urlData.publicUrl);
    return urlData.publicUrl;

  } catch (error) {
    console.error('Error uploading base64 to storage:', error);
    return base64Data; // Fallback to original base64
  }
}
