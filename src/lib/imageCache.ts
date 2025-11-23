// Image caching and optimization utilities

interface CachedImage {
  url: string;
  blob: Blob;
  timestamp: number;
  compressed: boolean;
}

const CACHE_NAME = 'pegasus-image-cache-v1';
const CACHE_EXPIRY = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_CACHE_SIZE = 50; // Maximum number of images to cache

class ImageCacheManager {
  private memoryCache = new Map<string, string>();
  private dbName = 'pegasus-image-db';
  private storeName = 'images';
  private db: IDBDatabase | null = null;

  async init() {
    if (this.db) return;

    return new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'url' });
        }
      };
    });
  }

  // Compress image using canvas
  async compressImage(blob: Blob, maxWidth = 1200, quality = 0.85): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);

      img.onload = () => {
        URL.revokeObjectURL(url);

        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Calculate new dimensions
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (compressedBlob) => {
            if (compressedBlob) {
              resolve(compressedBlob);
            } else {
              reject(new Error('Failed to compress image'));
            }
          },
          'image/webp',
          quality
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };

      img.src = url;
    });
  }

  // Save to IndexedDB
  async saveToIndexedDB(url: string, blob: Blob, compressed: boolean): Promise<void> {
    await this.init();
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);

      const data: CachedImage = {
        url,
        blob,
        timestamp: Date.now(),
        compressed,
      };

      const request = store.put(data);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Get from IndexedDB
  async getFromIndexedDB(url: string): Promise<CachedImage | null> {
    await this.init();
    if (!this.db) return null;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(url);

      request.onsuccess = () => {
        const data = request.result as CachedImage | undefined;
        
        // Check if expired
        if (data && Date.now() - data.timestamp > CACHE_EXPIRY) {
          this.deleteFromIndexedDB(url);
          resolve(null);
        } else {
          resolve(data || null);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  // Delete from IndexedDB
  async deleteFromIndexedDB(url: string): Promise<void> {
    await this.init();
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.delete(url);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Clean old entries
  async cleanOldEntries(): Promise<void> {
    await this.init();
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.openCursor();

      const toDelete: string[] = [];
      let count = 0;

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          count++;
          const data = cursor.value as CachedImage;
          
          // Delete if expired or exceeds max cache size
          if (Date.now() - data.timestamp > CACHE_EXPIRY || count > MAX_CACHE_SIZE) {
            toDelete.push(data.url);
          }
          
          cursor.continue();
        } else {
          // Delete marked entries
          Promise.all(toDelete.map(url => this.deleteFromIndexedDB(url)))
            .then(() => resolve())
            .catch(reject);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  // Get optimized image with caching
  async getOptimizedImage(url: string, compress = true): Promise<string> {
    // Check memory cache first
    const memCached = this.memoryCache.get(url);
    if (memCached) {
      console.log('📦 Image served from memory cache:', url.substring(0, 50));
      return memCached;
    }

    // Check IndexedDB cache
    const dbCached = await this.getFromIndexedDB(url);
    if (dbCached) {
      const objectUrl = URL.createObjectURL(dbCached.blob);
      this.memoryCache.set(url, objectUrl);
      console.log('💾 Image served from IndexedDB cache:', url.substring(0, 50));
      return objectUrl;
    }

    // Fetch and process image
    try {
      console.log('🌐 Fetching and caching image:', url.substring(0, 50));
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch image');

      let blob = await response.blob();

      // Compress if requested and image is large enough
      if (compress && blob.size > 100000) {
        try {
          const originalSize = blob.size;
          blob = await this.compressImage(blob);
          const savedPercent = Math.round((1 - blob.size / originalSize) * 100);
          console.log(`✨ Compressed image: ${savedPercent}% smaller`);
        } catch (error) {
          console.warn('Compression failed, using original:', error);
        }
      }

      // Create object URL
      const objectUrl = URL.createObjectURL(blob);

      // Save to caches
      this.memoryCache.set(url, objectUrl);
      await this.saveToIndexedDB(url, blob, compress);

      // Clean old entries periodically
      if (Math.random() < 0.1) {
        this.cleanOldEntries().catch(console.error);
      }

      return objectUrl;
    } catch (error) {
      console.error('Failed to cache image:', error);
      return url; // Fallback to original URL
    }
  }

  // Preload images in background
  async preloadImages(urls: string[]): Promise<void> {
    const promises = urls.map(url => 
      this.getOptimizedImage(url, true).catch(err => {
        console.warn('Failed to preload:', url, err);
        return url;
      })
    );

    await Promise.all(promises);
    console.log(`✅ Preloaded ${urls.length} images`);
  }

  // Clear all caches
  async clearCache(): Promise<void> {
    // Clear memory cache
    this.memoryCache.forEach(url => URL.revokeObjectURL(url));
    this.memoryCache.clear();

    // Clear IndexedDB
    await this.init();
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.clear();

      request.onsuccess = () => {
        console.log('🧹 Cache cleared');
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  // Get cache statistics
  async getCacheStats(): Promise<{ count: number; totalSize: number }> {
    await this.init();
    if (!this.db) return { count: 0, totalSize: 0 };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.openCursor();

      let count = 0;
      let totalSize = 0;

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          count++;
          totalSize += (cursor.value as CachedImage).blob.size;
          cursor.continue();
        } else {
          resolve({ count, totalSize });
        }
      };

      request.onerror = () => reject(request.error);
    });
  }
}

// Singleton instance
export const imageCache = new ImageCacheManager();
