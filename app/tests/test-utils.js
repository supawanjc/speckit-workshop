/**
 * Test utilities and helpers
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

/**
 * Mock photo data for testing
 */
export const mockAlbum = {
  id: 'album-test-001',
  name: 'Test Album',
  start_date: '2025-01-01',
  end_date: '2025-01-31',
  created_at: '2025-01-01T00:00:00Z',
  photo_count: 5,
  preview_photo_id: 'photo-001',
  custom_order: null,
  is_auto_generated: 0,
  is_deleted: 0,
};

export const mockPhoto = {
  id: 'photo-001',
  album_id: 'album-test-001',
  file_path: '/path/to/photo.jpg',
  filename: 'photo.jpg',
  date_taken: '2025-01-15T10:30:00Z',
  thumbnail_path: '/path/to/thumbnail.jpg',
  width: 3000,
  height: 2000,
  checksum: 'abc123def456',
  imported_at: '2025-01-01T00:00:00Z',
  is_deleted: 0,
};

/**
 * Database mock factory
 */
export function createMockDB() {
  return {
    prepare: vi.fn(() => ({
      get: vi.fn(),
      all: vi.fn(),
      run: vi.fn(),
    })),
    transaction: vi.fn((callback) => callback),
    close: vi.fn(),
  };
}

/**
 * IPC mock factory
 */
export function createMockIPC() {
  return {
    handle: vi.fn(),
    on: vi.fn(),
    send: vi.fn(),
    invoke: vi.fn(),
  };
}

/**
 * Wait for a condition to be true (useful for async tests)
 */
export async function waitFor(condition, timeout = 5000) {
  const startTime = Date.now();
  while (!condition()) {
    if (Date.now() - startTime > timeout) {
      throw new Error(`Timeout waiting for condition after ${timeout}ms`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/**
 * Generate test data
 */
export function generateMockPhotos(count) {
  const photos = [];
  for (let i = 0; i < count; i++) {
    photos.push({
      ...mockPhoto,
      id: `photo-${i.toString().padStart(3, '0')}`,
      file_path: `/path/to/photo-${i.toString().padStart(3, '0')}.jpg`,
    });
  }
  return photos;
}

/**
 * Performance measurement helper
 */
export class PerformanceTimer {
  constructor(name) {
    this.name = name;
    this.startTime = 0;
  }

  start() {
    this.startTime = performance.now();
  }

  end() {
    const duration = performance.now() - this.startTime;
    console.log(`[${this.name}] ${duration.toFixed(2)}ms`);
    return duration;
  }
}

export default {
  mockAlbum,
  mockPhoto,
  createMockDB,
  createMockIPC,
  waitFor,
  generateMockPhotos,
  PerformanceTimer,
};
