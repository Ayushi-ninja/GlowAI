export type CuratedProduct = {
  id: string;
  name: string;
  brand: string;
  category: string;
  price_inr: number;
  buy_url: string;
  platform: string;
  ingredients: string[];
  skin_types: string[];
  concerns: string[];
};

export type RoutineProductPick = {
  name: string;
  brand: string;
  price_inr?: number;
  buy_url?: string;
  platform?: string;
  key_ingredients?: string[];
  reason?: string;
  budget_alternative?: RoutineProductPick | null;
  curated: boolean;
};

export type RoutineStep = {
  step_order: number;
  title: string;
  instructions?: string;
  primary_product: RoutineProductPick;
};

export type QuizRoutinePayload = {
  skin_summary?: string;
  am_routine: RoutineStep[];
  pm_routine: RoutineStep[];
  weekly_treatments?: unknown[];
  ingredient_warnings?: unknown;
  pro_tips?: string[];
};

export type SkinProfilePayload = {
  skin_type?: string;
  concerns?: string[];
  skin_tone?: string;
  age?: number;
  climate?: string;
  budget?: string;
  allergies?: string[];
};
