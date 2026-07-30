// Test utilities for GlowAI testing

export const createMockSupabaseClient = () => ({
  from: jest.fn(() => ({
    insert: jest.fn(() => ({
      select: jest.fn(() => ({
        single: jest.fn(() => ({
          data: { id: 'test-id', created_at: new Date().toISOString() },
          error: null
        }))
      }))
    })),
    select: jest.fn(() => ({
      eq: jest.fn(() => ({
        single: jest.fn(() => ({
          data: { id: 'test-id', status: 'active' },
          error: null
        }))
      }))
    }))
  }))
});

export const createMockUser = () => ({
  id: 'test-user-123',
  email: 'test@example.com',
  name: 'Test User'
});

export const createMockRequest = (url: string, options: RequestInit = {}) => {
  return new Request(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });
};

export const waitFor = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Test data generators
export const generateTestSkincareData = () => ({
  skin_type: 'normal',
  concerns: ['acne', 'aging'],
  sensitivity: 'medium'
});

export const generateTestProductData = () => ({
  skin_type: 'oily',
  concerns: ['blackheads'],
  budget: 'medium'
});

export const generateTestTrendData = () => ({
  market_segment: 'luxury',
  time_period: 'monthly',
  geographic_region: 'global'
});

export const generateTestTryOnData = () => ({
  product_category: 'lipstick',
  skin_tone: 'medium',
  face_shape: 'oval'
});

// Mock implementations
export const mockSupabaseClient = createMockSupabaseClient();

// Setup and teardown utilities
export const setupTestEnvironment = () => {
  jest.clearAllMocks();
  process.env.NODE_ENV = 'test';
};

export const teardownTestEnvironment = () => {
  jest.restoreAllMocks();
};
