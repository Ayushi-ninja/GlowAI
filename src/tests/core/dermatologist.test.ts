import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import VirtualDermatologist from '@/lib/ai/virtual-dermatologist';
import { POST } from '@/app/api/dermatologist/analyze-photo/route';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createMockRequest } from '../test-utils';

// Supabase mocks
const mockSingle = jest.fn();
const mockSelectChain = jest.fn().mockReturnValue({
  single: mockSingle,
});
const mockInsertChain = jest.fn().mockReturnValue({
  select: jest.fn().mockReturnValue({
    single: mockSingle,
  }),
});
const mockOrder = jest.fn().mockResolvedValue({ data: [], error: null });
const mockEqChain = jest.fn().mockReturnValue({
  order: mockOrder,
  single: mockSingle,
});

const mockSupabase = {
  auth: {
    getUser: jest.fn(),
  },
  from: jest.fn((table: string) => {
    return {
      insert: mockInsertChain,
      select: mockSelectChain,
      eq: mockEqChain,
    };
  }),
  storage: {
    from: jest.fn().mockReturnValue({
      upload: jest.fn().mockResolvedValue({ data: {}, error: null }),
    }),
  },
};

// Expose mockSupabase on global context so the hoisted mock factory can access it at runtime
(global as any).mockSupabaseInstance = mockSupabase;

jest.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: jest.fn(() => (global as any).mockSupabaseInstance),
}));

describe('Virtual Dermatologist (Unit Tests)', () => {
  let dermatologist: VirtualDermatologist;

  beforeEach(() => {
    jest.clearAllMocks();
    dermatologist = VirtualDermatologist.getInstance();
  });

  test('getInstance should return a singleton instance', () => {
    const inst2 = VirtualDermatologist.getInstance();
    expect(dermatologist).toBe(inst2);
  });

  test('initialize should load AI models and complete successfully', async () => {
    await expect(dermatologist.initialize()).resolves.not.toThrow();
  });

  test('startConsultation should insert a new session in supabase and return it', async () => {
    mockSingle.mockResolvedValue({
      data: { id: 'session-789', status: 'active', user_id: 'user-123', type: 'ai_only' },
      error: null,
    });

    const session = await dermatologist.startConsultation('user-123', 'ai_only', { notes: 'dryness' });
    expect(mockSupabase.from).toHaveBeenCalledWith('consultation_sessions');
    expect(session.id).toBe('session-789');
  });

  test('analyzeSkinPhoto should validate photoUrl and fallback to neutral results on failure', async () => {
    const res = await dermatologist.analyzeSkinPhoto('user-123', 'session-789', '', {
      angle: 'front',
      lighting: 'bright',
      date_taken: new Date().toISOString(),
    });

    expect(res.is_simulated).toBe(true);
    expect(res.disclaimer).toContain('No valid image URL was provided');
    expect(res.findings.length).toBeGreaterThan(0);
  });

  test('analyzeSkinPhoto should perform simulated analysis and save results to Supabase on valid URL', async () => {
    const testPhotoUrl = 'https://example.com/photo.jpg';
    
    const res = await dermatologist.analyzeSkinPhoto('user-123', 'session-789', testPhotoUrl, {
      angle: 'front',
      lighting: 'bright',
      date_taken: new Date().toISOString(),
    });

    expect(res.is_simulated).toBe(true);
    expect(res.confidence).toBe(0);
    expect(res.analysis.skin_type).toBe('combination');
    expect(res.findings.length).toBeGreaterThan(0);
    expect(res.recommendations.length).toBeGreaterThan(0);

    // Verify database saving was called
    expect(mockSupabase.from).toHaveBeenCalledWith('skin_analyses');
  });

  test('generateComprehensiveConsultation should combine photo analysis, symptoms, and lifestyle factors', async () => {
    const symptomSession = {
      id: 'session-789',
      symptoms: [
        { symptom: 'Acne', duration: '2 weeks', severity: 3 as const }, // severity 3 converts to score 6
      ],
      lifestyle_factors: {
        diet: 'balanced',
        stress_level: 4 as const, // stress impact will be calculated
        sleep_hours: 5, // sleep deprivation will be calculated
        water_intake: '2L',
        exercise_frequency: 'rarely',
        sun_exposure: 'high', // sun damage risk calculated
        environmental_factors: [],
      },
      photos: [
        {
          url: 'https://example.com/photo.jpg',
          angle: 'front',
          lighting: 'bright',
          date_taken: new Date().toISOString(),
        },
      ],
    };

    const res = await dermatologist.generateComprehensiveConsultation('user-123', 'session-789', symptomSession);
    
    expect(res.analysis.analysis_type).toBe('comprehensive');
    expect(res.analysis.severity_scores.acne).toBe(6); // converted from 3 * 2
    expect(res.treatment_plan.immediate_actions.length).toBeGreaterThan(0);
    expect(res.lifestyle_recommendations.sleep.length).toBeGreaterThan(0);
    expect(res.lifestyle_recommendations.sun_protection.length).toBeGreaterThan(0);
    expect(res.follow_up_schedule.length).toBeGreaterThan(0);
  });
});

describe('Dermatologist Analyze Photo API Route (Integration Tests)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should return 401 if user is not authenticated', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error('Auth error') });

    const request = createMockRequest('http://localhost/api/dermatologist/analyze-photo', {
      method: 'POST',
    });

    const response = await POST(request);
    expect(response.status).toBe(401);

    const json = await response.json();
    expect(json.error).toBe('Authentication required');
  });

  test('should return 400 if photo or session_id is missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    });

    const request = createMockRequest('http://localhost/api/dermatologist/analyze-photo', {
      method: 'POST',
    });

    const mockFormData = {
      get: (key: string) => {
        if (key === 'session_id') return 'session-789';
        return null; // photo is missing
      }
    };
    request.formData = jest.fn().mockResolvedValue(mockFormData as any);

    const response = await POST(request);
    expect(response.status).toBe(400);

    const json = await response.json();
    expect(json.error).toBe('Photo is required');
  });

  test('should upload photo and return analysis result on success', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    });

    // Set process.env.NEXT_PUBLIC_SUPABASE_URL if not set
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';

    const request = createMockRequest('http://localhost/api/dermatologist/analyze-photo', {
      method: 'POST',
    });

    const mockFile = {} as any; // mock photo object
    const mockFormData = {
      get: (key: string) => {
        if (key === 'photo') return mockFile;
        if (key === 'session_id') return 'session-789';
        if (key === 'metadata') return JSON.stringify({ angle: 'front', lighting: 'bright', date_taken: '2026-06-08' });
        return null;
      }
    };
    request.formData = jest.fn().mockResolvedValue(mockFormData as any);

    const response = await POST(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.photo_url).toContain('https://supabase.example.com/storage/v1/object/public/skin-analysis/');
    expect(json.analysis.is_simulated).toBe(true);
  });
});
