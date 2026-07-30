import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { RecommendationEngine, SkinQuiz } from '@/lib/ai/recommendation-engine';
import { callSeraWithJSON } from '@/lib/ai/sera-json-client';
import { POST } from '@/app/api/routine/route';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { consumeScannerCredit } from '@/lib/scanner-rate-limit';
import { createMockRequest } from '../test-utils';

// Mock AI Client
jest.mock('@/lib/ai/sera-json-client', () => ({
  callSeraWithJSON: jest.fn(),
}));

// Mock Sera
jest.mock('@/lib/sera', () => ({
  callSera: jest.fn(),
  parseSeraJSON: jest.fn((raw: string) => JSON.parse(raw)),
}));

// Mock Rate Limits
jest.mock('@/lib/scanner-rate-limit', () => ({
  consumeScannerCredit: jest.fn(),
}));

// Mock Affiliate Links
jest.mock('@/lib/affiliate', () => ({
  appendAffiliateTag: jest.fn((url: string, platform: string) => `${url}?tag=glowai-${platform}`),
  detectPlatformFromUrl: jest.fn((url: string) => {
    if (url.includes('nykaa')) return 'nykaa';
    if (url.includes('amazon')) return 'amazon';
    return 'unknown';
  }),
}));

// Static Supabase Admin mocks so references can be checked in assertions
const mockUpsert = jest.fn().mockReturnValue({ error: null });
const mockInsert = jest.fn().mockReturnValue({ error: null });
const mockSelect = jest.fn().mockReturnValue({
  eq: jest.fn().mockReturnValue({
    maybeSingle: jest.fn().mockResolvedValue({ data: { is_pro: true }, error: null }),
  }),
});

const mockAdminFrom = jest.fn((table: string) => {
  if (table === 'users') {
    return { select: mockSelect };
  }
  if (table === 'skin_profiles') {
    return { upsert: mockUpsert };
  }
  if (table === 'routines') {
    return { insert: mockInsert };
  }
  return {
    select: mockSelect,
    upsert: mockUpsert,
    insert: mockInsert,
  };
});

const mockAdminClient = {
  from: mockAdminFrom,
};

jest.mock('@/lib/supabase/admin', () => ({
  getSupabaseAdmin: jest.fn(() => mockAdminClient),
}));

describe('Recommendation Engine (Unit Tests)', () => {
  const validQuiz: SkinQuiz = {
    skin_type: 'combination',
    concerns: ['acne', 'uneven_tone'],
    skin_tone: 'medium',
    age: 25,
    climate: 'humid',
    budget: 'mid',
    current_products: ['gentle cleanser'],
    allergies: ['salicylic acid'],
    routine_complexity: 'moderate',
    is_new_to_skincare: false,
  };

  const mockRoutineResponse = {
    skin_summary: 'Your combination skin needs balance.',
    am_steps: [
      {
        step_number: 1,
        step_name: 'Cleanser',
        product: {
          name: 'Gentle Cleanser',
          brand: 'BrandA',
          category: 'cleanser',
          price_inr: 450,
          buy_url: 'https://nykaa.com/product1',
          platform: 'nykaa',
          key_ingredients: ['glycerin'],
          reason: 'Cleanses without stripping',
          curated: true,
        },
        instructions: 'Apply to wet face',
        when_to_use: 'AM',
      },
    ],
    pm_steps: [],
    weekly_treatments: [],
    ingredient_warnings: [],
    pro_tips: ['Wear sunscreen daily.'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('validateQuiz should parse valid quiz data successfully', () => {
    const result = RecommendationEngine.validateQuiz(validQuiz);
    expect(result).toEqual(validQuiz);
  });

  test('validateQuiz should fail on invalid quiz data', () => {
    const invalidQuiz = { ...validQuiz, age: 5 }; // min age is 13
    expect(() => RecommendationEngine.validateQuiz(invalidQuiz)).toThrow();
  });

  test('generateRoutine should call Sera and return validated routine', async () => {
    (callSeraWithJSON as jest.Mock).mockResolvedValue(mockRoutineResponse);

    const routine = await RecommendationEngine.generateRoutine(validQuiz);

    expect(callSeraWithJSON).toHaveBeenCalled();
    expect(routine).toHaveProperty('skin_summary');
    expect(routine.am_steps[0].product.name).toBe('Gentle Cleanser');
  });

  test('generateRoutine should handle credit/billing errors gracefully', async () => {
    (callSeraWithJSON as jest.Mock).mockRejectedValue(new Error('Billing limit reached'));

    await expect(RecommendationEngine.generateRoutine(validQuiz)).rejects.toThrow(
      'AI service is temporarily unavailable. Please try again later.'
    );
  });

  test('generateRoutine should handle generic errors gracefully', async () => {
    (callSeraWithJSON as jest.Mock).mockRejectedValue(new Error('Some other error'));

    await expect(RecommendationEngine.generateRoutine(validQuiz)).rejects.toThrow(
      'Failed to generate skincare routine. Please try again.'
    );
  });
});

describe('Routine API Route (Integration Tests)', () => {
  const validQuizPayload = {
    skin_type: 'dry',
    concerns: ['dryness'],
    skin_tone: 'fair',
    age: 30,
    climate: 'cold',
    budget: 'premium',
    routine_complexity: 'minimal',
    is_new_to_skincare: true,
  };

  const mockSeraRoutineResponse = {
    skin_summary: 'Dry skin requires deep hydration.',
    am_steps: [
      {
        step_number: 1,
        step_name: 'Moisturizer',
        product: {
          name: 'Hydrating Cream',
          brand: 'BrandB',
          category: 'moisturizer',
          price_inr: 1200,
          buy_url: 'https://nykaa.com/cream',
          platform: 'nykaa',
          key_ingredients: ['hyaluronic acid'],
          reason: 'Hydrates deep layers',
          curated: false,
        },
        budget_alternative: {
          name: 'Budget Cream',
          brand: 'BrandC',
          category: 'moisturizer',
          price_inr: 350,
          buy_url: 'https://amazon.in/cream',
          platform: 'amazon',
          key_ingredients: ['glycerin'],
          reason: 'Cost-effective lock-in',
          curated: false,
        },
        instructions: 'Apply evenly',
        when_to_use: 'AM',
      },
    ],
    pm_steps: [],
    weekly_treatments: [],
    ingredient_warnings: [],
    pro_tips: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should return 400 if quiz payload validation fails', async () => {
    const request = createMockRequest('http://localhost/api/routine', {
      method: 'POST',
      body: JSON.stringify({ age: 10 }), // invalid payload
    });

    const response = await POST(request);
    expect(response.status).toBe(400);

    const json = await response.json();
    expect(json.success).toBe(false);
    expect(json.error).toBe('Invalid quiz data');
  });

  test('should return 429 if rate limit is reached', async () => {
    const mockGetUser = jest.fn().mockResolvedValue({ data: { user: null }, error: null });
    (createSupabaseServerClient as jest.Mock).mockReturnValue({
      auth: { getUser: mockGetUser },
    });

    (consumeScannerCredit as jest.Mock).mockResolvedValue({
      ok: false,
      tier: 'anon',
      scans: 1,
      limit: 1,
    });

    const request = createMockRequest('http://localhost/api/routine', {
      method: 'POST',
      body: JSON.stringify(validQuizPayload),
    });

    const response = await POST(request);
    expect(response.status).toBe(429);

    const json = await response.json();
    expect(json.success).toBe(false);
    expect(json.error).toBe('Daily routine limit reached');
  });

  test('should generate routine and append affiliate tags for anonymous users', async () => {
    const mockGetUser = jest.fn().mockResolvedValue({ data: { user: null }, error: null });
    (createSupabaseServerClient as jest.Mock).mockReturnValue({
      auth: { getUser: mockGetUser },
    });

    (consumeScannerCredit as jest.Mock).mockResolvedValue({
      ok: true,
      tier: 'anon',
      scans: 0,
      limit: 1,
    });

    const { callSera } = require('@/lib/sera');
    (callSera as jest.Mock).mockResolvedValue(JSON.stringify(mockSeraRoutineResponse));

    const request = createMockRequest('http://localhost/api/routine', {
      method: 'POST',
      body: JSON.stringify(validQuizPayload),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.routine.am_steps[0].product.buy_url).toContain('tag=glowai-nykaa');
    expect(json.routine.am_steps[0].budget_alternative.buy_url).toContain('tag=glowai-amazon');
    expect(json.isAuthenticated).toBe(false);
  });

  test('should generate routine and persist to DB for authenticated users', async () => {
    const mockUser = { id: 'test-user-123', email: 'test@example.com' };
    const mockGetUser = jest.fn().mockResolvedValue({ data: { user: mockUser }, error: null });
    (createSupabaseServerClient as jest.Mock).mockReturnValue({
      auth: { getUser: mockGetUser },
    });

    (consumeScannerCredit as jest.Mock).mockResolvedValue({
      ok: true,
      tier: 'free',
      scans: 1,
      limit: 3,
    });

    const { callSera } = require('@/lib/sera');
    (callSera as jest.Mock).mockResolvedValue(JSON.stringify(mockSeraRoutineResponse));

    const request = createMockRequest('http://localhost/api/routine', {
      method: 'POST',
      body: JSON.stringify(validQuizPayload),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.isAuthenticated).toBe(true);

    const adminClient = getSupabaseAdmin();
    expect(adminClient.from).toHaveBeenCalledWith('skin_profiles');
    expect(adminClient.from).toHaveBeenCalledWith('routines');
  });
});
