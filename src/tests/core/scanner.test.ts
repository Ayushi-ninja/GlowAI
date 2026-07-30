import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { IngredientScanner, ScannerInput, ScannerResult } from '@/lib/ai/ingredient-scanner';
import { callSeraWithJSON } from '@/lib/ai/sera-json-client';
import { POST } from '@/app/api/scanner/route';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { consumeScannerCredit } from '@/lib/scanner-rate-limit';
import { createMockRequest } from '../test-utils';

// Mock AI client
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

describe('Ingredient Scanner (Unit Tests)', () => {
  const validScannerInput: ScannerInput = {
    products: ['Product A', 'Product B'],
    user_skin_type: 'sensitive',
  };

  const mockScannerResult: ScannerResult = {
    conflicts: [
      {
        severity: 'high',
        title: 'Retinol and AHA Conflict',
        explanation: 'Using Retinol and AHA together causes extreme irritation.',
        involved_products: ['Product A', 'Product B'],
        recommendation: 'Use Product A in the AM and Product B in the PM.',
      },
    ],
    am_order: [],
    pm_order: [],
    skin_type_warnings: ['Product B contains fragrance which may irritate sensitive skin.'],
    general_tips: ['Always use sunscreen.'],
    overall_safety_score: 4,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('validateInput should parse valid inputs successfully', () => {
    const result = IngredientScanner.validateInput(validScannerInput);
    expect(result).toEqual(validScannerInput);
  });

  test('validateInput should fail on invalid input (too few products)', () => {
    const invalidInput = {
      products: ['Product A'], // minimum is 2
    };
    expect(() => IngredientScanner.validateInput(invalidInput)).toThrow();
  });

  test('scanIngredients should return validated scanner results', async () => {
    (callSeraWithJSON as jest.Mock).mockResolvedValue(mockScannerResult);

    const result = await IngredientScanner.scanIngredients(validScannerInput);
    expect(callSeraWithJSON).toHaveBeenCalled();
    expect(result).toEqual(mockScannerResult);
    expect(result.overall_safety_score).toBe(4);
  });

  test('scanIngredients should propagate errors if AI call fails', async () => {
    (callSeraWithJSON as jest.Mock).mockRejectedValue(new Error('AI failed'));

    await expect(IngredientScanner.scanIngredients(validScannerInput)).rejects.toThrow(
      'Failed to analyze ingredient conflicts. Please try again.'
    );
  });

  test('generateShareableSummary should format high-severity conflicts correctly', () => {
    const summary = IngredientScanner.generateShareableSummary(mockScannerResult);
    expect(summary).toContain('Safety Score: 4/10');
    expect(summary).toContain('⚠️  HIGH RISK CONFLICTS (1)');
    expect(summary).toContain('Retinol and AHA Conflict');
    expect(summary).toContain('Use Product A in the AM and Product B in the PM.');
  });

  test('generateShareableSummary should format caution-only conflicts correctly', () => {
    const cautionResult: ScannerResult = {
      ...mockScannerResult,
      conflicts: [
        {
          severity: 'caution',
          title: 'Mild Dryness Warning',
          explanation: 'Both products are slightly drying.',
          involved_products: ['Product A', 'Product B'],
          recommendation: 'Moisturize well.',
        },
      ],
      overall_safety_score: 7,
    };
    const summary = IngredientScanner.generateShareableSummary(cautionResult);
    expect(summary).toContain('Safety Score: 7/10');
    expect(summary).toContain('⚡ CAUTIONS (1)');
    expect(summary).not.toContain('⚠️  HIGH RISK CONFLICTS');
  });

  test('generateShareableSummary should format no-conflict results correctly', () => {
    const safeResult: ScannerResult = {
      ...mockScannerResult,
      conflicts: [],
      overall_safety_score: 10,
    };
    const summary = IngredientScanner.generateShareableSummary(safeResult);
    expect(summary).toContain('Safety Score: 10/10');
    expect(summary).toContain('✅ No major conflicts detected!');
  });
});

describe('Scanner API Route (Integration Tests)', () => {
  const validApiPayload = {
    products: [
      { name: 'Retinol 0.5%', brand: 'BrandX' },
      { name: 'Glycolic Acid Toner', brand: 'BrandY' },
    ],
    skinType: 'oily',
  };

  const mockSeraScannerResponse = {
    overall_verdict: 'conflicts_found',
    summary: 'Detected conflicts between active ingredients.',
    conflicts: [
      {
        severity: 'high',
        title: 'Retinol + AHA',
        explanation: 'Avoid layering Retinol with Glycolic Acid.',
        involved_products: ['Retinol 0.5% by BrandX', 'Glycolic Acid Toner by BrandY'],
        recommendation: 'Alternate nights.',
      },
    ],
    layering_order: {
      am: [],
      pm: [],
      notes: 'Use SPF the morning after Retinol.',
    },
    skin_type_flags: [],
    safe_combinations: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should return 400 if validation fails due to empty products', async () => {
    const request = createMockRequest('http://localhost/api/scanner', {
      method: 'POST',
      body: JSON.stringify({ products: [], skinType: 'dry' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);

    const json = await response.json();
    expect(json.success).toBe(false);
  });

  test('should return 429 if rate limit exceeded', async () => {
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

    const request = createMockRequest('http://localhost/api/scanner', {
      method: 'POST',
      body: JSON.stringify(validApiPayload),
    });

    const response = await POST(request);
    expect(response.status).toBe(429);

    const json = await response.json();
    expect(json.success).toBe(false);
    expect(json.error).toContain('Daily scan limit reached');
  });

  test('should run scan successfully for authenticated free user', async () => {
    const mockUser = { id: 'test-user-123', email: 'test@example.com' };
    const mockGetUser = jest.fn().mockResolvedValue({ data: { user: mockUser }, error: null });
    const mockSingle = jest.fn().mockResolvedValue({ data: { is_pro: false }, error: null });
    const mockEq = jest.fn().mockReturnValue({ maybeSingle: mockSingle });
    const mockFrom = jest.fn().mockReturnValue({ select: jest.fn().mockReturnValue({ eq: mockEq }) });
    
    (createSupabaseServerClient as jest.Mock).mockReturnValue({
      auth: { getUser: mockGetUser },
      from: mockFrom,
    });

    (consumeScannerCredit as jest.Mock).mockResolvedValue({
      ok: true,
      tier: 'free',
      scans: 2,
      limit: 3,
    });

    const { callSera } = require('@/lib/sera');
    (callSera as jest.Mock).mockResolvedValue(JSON.stringify(mockSeraScannerResponse));

    const request = createMockRequest('http://localhost/api/scanner', {
      method: 'POST',
      body: JSON.stringify(validApiPayload),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.scan.overall_verdict).toBe('conflicts_found');
    expect(json.rateLimit.tier).toBe('free');
  });
});
