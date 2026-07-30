/**
 * @jest-environment node
 */
import { describe, test, expect, beforeEach, jest, afterEach, beforeAll } from '@jest/globals';
import { createMockRequest } from '../test-utils';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const mockGetUser = jest.fn();
const mockSingle = jest.fn();
const mockOrder = jest.fn();
const mockDelete = jest.fn();
const mockInsert = jest.fn();
const mockSelect = jest.fn();
const mockEq = jest.fn();
const mockUpdate = jest.fn();
const mockStorageUpload = jest.fn();
const mockStorageRemove = jest.fn();
const mockCreateSignedUrl = jest.fn();

const mockStorageFrom = jest.fn(() => ({
  upload: mockStorageUpload,
  remove: mockStorageRemove,
  createSignedUrl: mockCreateSignedUrl,
}));

const mockSupabase = {
  auth: {
    getUser: mockGetUser,
  },
  storage: {
    from: mockStorageFrom,
  },
  from: jest.fn(() => ({
    select: mockSelect,
    insert: mockInsert,
    delete: mockDelete,
    update: mockUpdate,
    eq: mockEq,
  })),
};

import { GET, POST, DELETE } from '@/app/api/user/progress/photos/route';

describe('Progress Photos API Route (Integration Tests)', () => {
  beforeAll(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://tyw.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-1234567890';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-1234567890';
  });

  beforeEach(() => {
    jest.clearAllMocks();
    (createSupabaseServerClient as jest.Mock).mockReturnValue(mockSupabase);

    mockStorageUpload.mockResolvedValue({ data: { path: 'user-123/123-photo.jpg' }, error: null });
    mockStorageRemove.mockResolvedValue({ data: [], error: null });
    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://tyw.supabase.co/storage/v1/object/sign/progress-photos/user-123/p1.jpg?token=abc' },
      error: null,
    });

    mockUpdate.mockReturnValue({
      eq: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: mockSingle,
        })
      })
    });
    mockSelect.mockReturnValue({
      eq: jest.fn().mockReturnValue({
        single: mockSingle,
        order: mockOrder,
      }),
    });

    mockInsert.mockReturnValue({
      select: jest.fn().mockReturnValue({
        single: mockSingle,
      }),
    });

    mockDelete.mockReturnValue({
      eq: mockEq,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/user/progress/photos', () => {
    test('should return 401 if user is not authenticated', async () => {
      mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('Auth error') });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'GET' });
      const response = await GET(request);

      expect(response.status).toBe(401);
      const json = await response.json();
      expect(json.error).toBe('Authentication required');
    });

    test('should return 403 if user is not a Pro subscriber', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle.mockResolvedValue({ data: { is_pro: false }, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'GET' });
      const response = await GET(request);

      expect(response.status).toBe(403);
      const json = await response.json();
      expect(json.error).toBe('Pro subscription required');
    });

    test('should return signed URLs for progress photos if Pro subscriber', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle.mockResolvedValue({ data: { is_pro: true }, error: null });

      const mockPhotos = [
        {
          id: 'p-1',
          user_id: 'user-123',
          photo_url: 'user-123/p1.jpg',
          captured_at: new Date().toISOString(),
        }
      ];
      mockOrder.mockResolvedValue({ data: mockPhotos, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'GET' });
      const response = await GET(request);

      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);
      expect(json.photos[0].photo_url).toContain('storage/v1/object/sign/progress-photos');
      expect(mockStorageFrom).toHaveBeenCalledWith('progress-photos');
    });
  });

  describe('POST /api/user/progress/photos', () => {
    test('should return 401 if user is not authenticated', async () => {
      mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('Auth error') });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'POST' });
      const response = await POST(request);

      expect(response.status).toBe(401);
    });

    test('should return 400 if no file is provided', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle.mockResolvedValue({ data: { is_pro: true }, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'POST' });
      const mockFormData = {
        get: (key: string) => null,
      };
      request.formData = jest.fn().mockResolvedValue(mockFormData as any);

      const response = await POST(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.error).toBe('No photo provided');
    });

    test('should return 400 if file is not an image', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle.mockResolvedValue({ data: { is_pro: true }, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'POST' });
      const mockFile = {
        type: 'text/plain',
        size: 1024,
      };
      const mockFormData = {
        get: (key: string) => mockFile,
      };
      request.formData = jest.fn().mockResolvedValue(mockFormData as any);

      const response = await POST(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.error).toBe('File must be an image');
    });

    test('should return 400 if file exceeds size limit', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle.mockResolvedValue({ data: { is_pro: true }, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'POST' });
      const mockFile = {
        type: 'image/jpeg',
        size: 11 * 1024 * 1024,
      };
      const mockFormData = {
        get: (key: string) => mockFile,
      };
      request.formData = jest.fn().mockResolvedValue(mockFormData as any);

      const response = await POST(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.error).toBe('File size must be less than 10MB');
    });

    test('should upload image to Supabase Storage and save to DB on successful POST', async () => {
      jest.useFakeTimers();
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle
        .mockResolvedValueOnce({ data: { is_pro: true }, error: null })
        .mockResolvedValueOnce({
          data: {
            id: 'photo-789',
            user_id: 'user-123',
            photo_url: 'user-123/123-test.png',
            captured_at: new Date().toISOString(),
          },
          error: null,
        });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'POST' });

      const mockFile = {
        type: 'image/png',
        size: 1024 * 1024,
        name: 'test.png',
      };
      const mockFormData = {
        get: (key: string) => mockFile,
      };
      request.formData = jest.fn().mockResolvedValue(mockFormData as any);

      const response = await POST(request);
      expect(response.status).toBe(200);

      const json = await response.json();
      expect(json.success).toBe(true);
      expect(json.photo.id).toBe('photo-789');
      expect(json.photo.photo_url).toContain('storage/v1/object/sign/progress-photos');
      expect(mockStorageUpload).toHaveBeenCalled();
      await jest.runAllTimersAsync();
      jest.useRealTimers();
    });
  });

  describe('DELETE /api/user/progress/photos', () => {
    test('should return 401 if user is not authenticated', async () => {
      mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('Auth error') });

      const request = createMockRequest('http://localhost/api/user/progress/photos?id=photo-123', { method: 'DELETE' });
      const response = await DELETE(request);

      expect(response.status).toBe(401);
    });

    test('should return 403 if user is not a Pro subscriber', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle.mockResolvedValue({ data: { is_pro: false }, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos?id=photo-123', { method: 'DELETE' });
      const response = await DELETE(request);

      expect(response.status).toBe(403);
    });

    test('should return 400 if ID parameter is missing', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle.mockResolvedValue({ data: { is_pro: true }, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos', { method: 'DELETE' });
      const response = await DELETE(request);

      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.error).toBe('Photo ID is required');
    });

    test('should return 404 if photo record does not exist', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle
        .mockResolvedValueOnce({ data: { is_pro: true }, error: null })
        .mockResolvedValueOnce({ data: null, error: new Error('Not found') });

      const request = createMockRequest('http://localhost/api/user/progress/photos?id=photo-nonexistent', { method: 'DELETE' });
      const response = await DELETE(request);

      expect(response.status).toBe(404);
      const json = await response.json();
      expect(json.error).toBe('Photo not found');
    });

    test('should return 403 if user does not own the photo', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle
        .mockResolvedValueOnce({ data: { is_pro: true }, error: null })
        .mockResolvedValueOnce({ data: { id: 'photo-123', user_id: 'other-user' }, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos?id=photo-123', { method: 'DELETE' });
      const response = await DELETE(request);

      expect(response.status).toBe(403);
      const json = await response.json();
      expect(json.error).toBe('Unauthorized');
    });

    test('should successfully delete file from Storage and remove record from DB', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
      mockSingle
        .mockResolvedValueOnce({ data: { is_pro: true }, error: null })
        .mockResolvedValueOnce({
          data: {
            id: 'photo-123',
            user_id: 'user-123',
            photo_url: 'user-123/p1.jpg',
          },
          error: null,
        });

      mockEq.mockResolvedValue({ data: {}, error: null });

      const request = createMockRequest('http://localhost/api/user/progress/photos?id=photo-123', { method: 'DELETE' });
      const response = await DELETE(request);

      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);

      expect(mockStorageRemove).toHaveBeenCalledWith(['user-123/p1.jpg']);
      expect(mockSupabase.from).toHaveBeenCalledWith('skin_photos');
      expect(mockDelete).toHaveBeenCalled();
      expect(mockEq).toHaveBeenCalledWith('id', 'photo-123');
    });
  });
});
