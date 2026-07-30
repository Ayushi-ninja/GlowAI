export interface QuizQuestion {
  id: string;
  title: string;
  subtitle: string;
  type: 'single' | 'multiple' | 'text' | 'number' | 'select';
  options?: Array<{
    value: string;
    label: string;
    description?: string;
  }>;
  required: boolean;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface QuizAnswers {
  skin_type: string;
  concerns: string[];
  skin_tone: string;
  age: number;
  climate: string;
  budget: string;
  current_products: string[];
  allergies: string[];
  routine_complexity: string;
  is_new_to_skincare: boolean;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'skin_type',
    title: 'What is your skin type?',
    subtitle: 'This helps us understand your skin\'s natural behavior',
    type: 'single',
    required: true,
    options: [
      {
        value: 'oily',
        label: 'Oily',
        description: 'Skin feels greasy, shiny, or oily throughout the day'
      },
      {
        value: 'dry',
        label: 'Dry',
        description: 'Skin feels tight, rough, or flaky, especially after cleansing'
      },
      {
        value: 'combination',
        label: 'Combination',
        description: 'Oily in some areas (T-zone) and dry in others'
      },
      {
        value: 'normal',
        label: 'Normal',
        description: 'Balanced, not too oily or dry'
      },
      {
        value: 'sensitive',
        label: 'Sensitive',
        description: 'Easily irritated, red, or reactive to products'
      }
    ]
  },
  {
    id: 'concerns',
    title: 'What are your main skin concerns?',
    subtitle: 'Select all that apply (we\'ll prioritize the most important ones)',
    type: 'multiple',
    required: true,
    options: [
      { value: 'acne', label: 'Acne & Breakouts' },
      { value: 'oiliness', label: 'Excess Oil Production' },
      { value: 'dryness', label: 'Dryness & Dehydration' },
      { value: 'fine_lines', label: 'Fine Lines & Wrinkles' },
      { value: 'uneven_tone', label: 'Uneven Skin Tone' },
      { value: 'dark_spots', label: 'Dark Spots & Pigmentation' },
      { value: 'large_pores', label: 'Large Pores' },
      { value: 'sensitivity', label: 'Sensitivity & Redness' },
      { value: 'dullness', label: 'Dullness & Lack of Glow' },
      { value: 'texture', label: 'Rough Texture' }
    ]
  },
  {
    id: 'skin_tone',
    title: 'What is your skin tone?',
    subtitle: 'This helps us recommend products suitable for Indian skin tones',
    type: 'single',
    required: true,
    options: [
      { value: 'fair', label: 'Fair (Light)' },
      { value: 'light', label: 'Light (Medium-Fair)' },
      { value: 'medium', label: 'Medium (Medium)' },
      { value: 'olive', label: 'Olive (Medium-Dark)' },
      { value: 'deep', label: 'Deep (Dark)' },
      { value: 'dark', label: 'Dark (Very Deep)' }
    ]
  },
  {
    id: 'age',
    title: 'What is your age?',
    subtitle: 'Age helps us understand your skin\'s changing needs',
    type: 'number',
    required: true,
    validation: { min: 13, max: 80 }
  },
  {
    id: 'climate',
    title: 'What climate do you live in?',
    subtitle: 'Climate affects how your skin behaves and what products work best',
    type: 'single',
    required: true,
    options: [
      { value: 'humid', label: 'Humid (Coastal areas, high humidity)' },
      { value: 'dry', label: 'Dry (Arid regions, low humidity)' },
      { value: 'tropical', label: 'Tropical (Hot and humid year-round)' },
      { value: 'temperate', label: 'Temperate (Moderate, seasonal changes)' },
      { value: 'cold', label: 'Cold (Cold winters, mild summers)' }
    ]
  },
  {
    id: 'budget',
    title: 'What is your monthly skincare budget?',
    subtitle: 'This helps us recommend products within your price range',
    type: 'single',
    required: true,
    options: [
      { value: 'budget', label: 'Budget (Under ₹500 per product)' },
      { value: 'mid', label: 'Mid-range (₹500-1500 per product)' },
      { value: 'premium', label: 'Premium (₹1500+ per product)' }
    ]
  },
  {
    id: 'current_products',
    title: 'What skincare products are you currently using?',
    subtitle: 'List the products you use regularly (brand + name)',
    type: 'text',
    required: false
  },
  {
    id: 'allergies',
    title: 'Do you have any known allergies or sensitivities?',
    subtitle: 'List ingredients or products that cause reactions',
    type: 'text',
    required: false
  },
  {
    id: 'routine_complexity',
    title: 'How complex do you want your skincare routine to be?',
    subtitle: 'We\'ll match your routine to your lifestyle preferences',
    type: 'single',
    required: true,
    options: [
      {
        value: 'minimal',
        label: 'Minimal',
        description: '3-4 steps total, quick and simple'
      },
      {
        value: 'moderate',
        label: 'Moderate',
        description: '5-7 steps, balanced approach'
      },
      {
        value: 'comprehensive',
        label: 'Comprehensive',
        description: '8+ steps, complete skincare regimen'
      }
    ]
  },
  {
    id: 'is_new_to_skincare',
    title: 'Are you new to skincare?',
    subtitle: 'This helps us explain things better and avoid jargon',
    type: 'single',
    required: true,
    options: [
      { value: 'true', label: 'Yes, I\'m just starting out' },
      { value: 'false', label: 'No, I have some experience' }
    ]
  }
];

export function validateQuizAnswers(answers: Partial<QuizAnswers>): QuizAnswers {
  const requiredFields = ['skin_type', 'concerns', 'skin_tone', 'age', 'climate', 'budget', 'routine_complexity', 'is_new_to_skincare'];
  
  for (const field of requiredFields) {
    if (answers[field as keyof QuizAnswers] == null) {
      throw new Error(`${field} is required`);
    }
  }

  if (!Array.isArray(answers.concerns) || answers.concerns.length === 0) {
    throw new Error('At least one skin concern is required');
  }

  if (typeof answers.age !== 'number' || answers.age < 13 || answers.age > 80) {
    throw new Error('Age must be between 13 and 80');
  }

  return {
    skin_type: answers.skin_type!,
    concerns: answers.concerns!,
    skin_tone: answers.skin_tone!,
    age: answers.age!,
    climate: answers.climate!,
    budget: answers.budget!,
    current_products: answers.current_products || [],
    allergies: answers.allergies || [],
    routine_complexity: answers.routine_complexity!,
    is_new_to_skincare: answers.is_new_to_skincare!
  };
}

export function parseCurrentProducts(input: string): string[] {
  if (!input || !input.trim()) return [];
  
  return input
    .split(/[,;\n]/)
    .map(product => product.trim())
    .filter(product => product.length > 0);
}

export function parseAllergies(input: string): string[] {
  if (!input || !input.trim()) return [];
  
  return input
    .split(/[,;\n]/)
    .map(allergy => allergy.trim())
    .filter(allergy => allergy.length > 0);
}
