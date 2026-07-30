import { createSupabaseServerClient } from "@/lib/supabase/server";

// ── Vision analysis ───────────────────────────────────────────────────────────
// Prefer Ollama multimodal (SERA_VISION_MODEL). Fall back to labelled demo data
// only when vision is unavailable.
const PHOTO_ANALYSIS_IS_SIMULATED = false;

const SIMULATED_ANALYSIS_DISCLAIMER =
  "This is a demo analysis only — your photo was not examined by an AI model. " +
  "Results shown are placeholder data, not a medical diagnosis. " +
  "Please consult a qualified dermatologist for any real skin concerns.";

const VISION_ANALYSIS_DISCLAIMER =
  "Not medical advice. GlowAI photo analysis is educational and may be inaccurate. " +
  "Consult a qualified dermatologist for diagnosis or treatment.";

interface PhotoAnalysisResult {
  skin_type: string;
  concerns: string[];
  severity_scores: Record<string, number>;
  detected_conditions?: string[];
  skin_health_score: number;
  /** 0 when simulated — NOT a real AI confidence score */
  confidence: number;
  analysis_timestamp: string;
  recommendations?: string[];
  /** true when this result comes from the demo/placeholder path, not a real model */
  is_simulated?: boolean;
  /** human-readable disclaimer; always display to the user when is_simulated is true */
  disclaimer?: string;
}

interface SymptomAnalysis {
  concerns: string[];
  severity_scores: Record<string, number>;
}

interface LifestyleAnalysis extends Record<string, number> {}

interface TreatmentPlan {
  immediate_actions: string[];
  short_term_goals: string[];
  long_term_goals: string[];
  product_recommendations: string[];
  professional_treatments: string[];
}

interface LifestyleRecommendations {
  diet: string[];
  stress_management: string[];
  sleep: string[];
  exercise: string[];
  sun_protection: string[];
  skincare_routine: string[];
}

interface FollowUpAppointment {
  timeline: string;
  purpose: string;
  type: 'virtual' | 'in_person';
  focus_areas: string[];
}

interface ConsultationReport {
  summary: {
    consultation_date: string;
    consultation_type: string;
    duration: number | null;
    primary_concerns: string[];
    overall_skin_health: number;
  };
  analysis: SkinAnalysis | null;
  recommendations: SkinAnalysis['recommendations'] | null;
  progress_tracking: unknown;
}

interface SkinAnalysis {
  id: string;
  user_id: string;
  session_id: string;
  analysis_type: 'visual' | 'symptom_based' | 'comprehensive';
  skin_type: 'oily' | 'dry' | 'combination' | 'normal' | 'sensitive';
  concerns: string[];
  severity_scores: Record<string, number>;
  recommendations: Array<{
    category: 'product' | 'routine' | 'lifestyle' | 'professional';
    priority: 'high' | 'medium' | 'low';
    title: string;
    description: string;
    action_steps: string[];
    timeline: string;
    products?: Array<{
      name: string;
      brand: string;
      category: string;
      key_ingredients: string[];
      usage_instructions: string;
    }>;
  }>;
  risk_factors: Array<{
    factor: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    mitigation: string[];
  }>;
  follow_up_needed: boolean;
  follow_up_timeline?: string;
  confidence_score: number;
  created_at: string;
}

interface ConsultationSession {
  id: string;
  user_id: string;
  dermatologist_id?: string;
  type: 'ai_only' | 'ai_assisted' | 'human_dermatologist';
  status: 'active' | 'completed' | 'cancelled' | 'rescheduled';
  scheduled_at?: string;
  started_at?: string;
  completed_at?: string;
  duration_minutes?: number;
  symptoms: Array<{
    symptom: string;
    duration: string;
    severity: 1 | 2 | 3 | 4 | 5;
    triggers?: string[];
    previous_treatments?: string[];
  }>;
  medical_history: {
    allergies: string[];
    medications: string[];
    conditions: string[];
    family_history: string[];
  };
  lifestyle_factors: {
    diet: string;
    stress_level: 1 | 2 | 3 | 4 | 5;
    sleep_hours: number;
    water_intake: string;
    exercise_frequency: string;
    sun_exposure: string;
    environmental_factors: string[];
  };
  photos: Array<{
    url: string;
    angle: string;
    lighting: string;
    date_taken: string;
    analysis_results?: PhotoAnalysisResult;
  }>;
  notes: string;
  prescription?: {
    medications: Array<{
      name: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions: string;
    }>;
    treatments: Array<{
      name: string;
      description: string;
      frequency: string;
      duration: string;
    }>;
  };
  follow_up_appointments: Array<{
    date: string;
    purpose: string;
    type: 'in_person' | 'virtual';
  }>;
  cost: number;
  payment_status: 'pending' | 'paid' | 'refunded';
  created_at: string;
  updated_at: string;
}

interface Dermatologist {
  id: string;
  user_id: string;
  name: string;
  specializations: string[];
  qualifications: Array<{
    degree: string;
    institution: string;
    year: number;
  }>;
  experience_years: number;
  languages: string[];
  consultation_fee: number;
  availability: {
    days: string[];
    time_slots: string[];
    timezone: string;
  };
  rating: number;
  review_count: number;
  bio: string;
  photo_url?: string;
  verified: boolean;
  license_number: string;
  consultation_methods: ('virtual' | 'in_person')[];
}

export class VirtualDermatologist {
  private static instance: VirtualDermatologist;
  private aiModels: Map<string, any> = new Map();

  static getInstance(): VirtualDermatologist {
    if (!VirtualDermatologist.instance) {
      VirtualDermatologist.instance = new VirtualDermatologist();
    }
    return VirtualDermatologist.instance;
  }

  async initialize(): Promise<void> {
    try {
      await this.loadAIModels();
      console.info('Virtual dermatologist system initialized');
    } catch (error) {
      console.error('Error initializing virtual dermatologist:', error);
    }
  }

  private async loadAIModels(): Promise<void> {
    // Real backends available in this codebase (not fictional accuracy scores).
    const visionModel = process.env.SERA_VISION_MODEL || process.env.SERA_MODEL_NAME || "sera";
    this.aiModels.set("skin_photo_vision", {
      provider: "ollama",
      model: visionModel,
      endpoint: "callSeraVision / analyzeSkinPhotoVision",
      status: "ready_when_ollama_up",
    });
    this.aiModels.set("routine_recommendation", {
      provider: "ollama",
      model: process.env.SERA_MODEL_NAME || "sera",
      endpoint: "generateRoutine / RecommendationEngine",
      status: "ready_when_ollama_up",
    });
    this.aiModels.set("ingredient_scanner", {
      provider: "ollama",
      model: process.env.SERA_MODEL_NAME || "sera",
      endpoint: "scanIngredients",
      status: "ready_when_ollama_up",
    });
  }

  async startConsultation(
    userId: string,
    consultationType: ConsultationSession['type'],
    initialData?: Partial<ConsultationSession>
  ): Promise<ConsultationSession> {
    const supabase = createSupabaseServerClient();

    try {
      const session: Partial<ConsultationSession> = {
        user_id: userId,
        type: consultationType,
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...initialData
      };

      const { data, error } = await supabase
        .from('consultation_sessions')
        .insert(session)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error starting consultation:', error);
      throw error;
    }
  }

  async analyzeSkinPhoto(
    userId: string,
    sessionId: string,
    photoUrl: string,
    metadata: {
      angle: string;
      lighting: string;
      date_taken: string;
    }
  ): Promise<{
    analysis: PhotoAnalysisResult;
    /** 0 when simulated — not a real AI confidence score */
    confidence: number;
    /** true when demo/placeholder data is returned instead of real inference */
    is_simulated: boolean;
    /** disclaimer text; always display this to the user when is_simulated is true */
    disclaimer: string;
    findings: string[];
    recommendations: string[];
  }> {
    try {
      // performPhotoAnalysis handles image validation internally and always
      // returns a clearly-labelled result (is_simulated, disclaimer).
      const analysis = await this.performPhotoAnalysis(photoUrl);

      const findings = this.generateFindingsFromAnalysis(analysis);
      const recommendations = this.generateRecommendationsFromAnalysis(analysis);

      // Always prepend the disclaimer as the first finding when data is simulated
      // so every consumer of this API sees the caveat prominently.
      if (analysis.is_simulated) {
        findings.unshift(analysis.disclaimer ?? SIMULATED_ANALYSIS_DISCLAIMER);
      }

      // Save analysis results
      await this.saveAnalysisResults(userId, sessionId, analysis, findings, recommendations);

      return {
        analysis,
        confidence: analysis.confidence,          // 0 when simulated
        is_simulated: analysis.is_simulated ?? false,
        disclaimer: analysis.disclaimer ?? "",
        findings,
        recommendations,
      };
    } catch (error) {
      console.error("Error analyzing skin photo:", error);
      throw error;
    }
  }

  private async performPhotoAnalysis(photoUrl: string): Promise<PhotoAnalysisResult> {
    const hasValidUrl =
      typeof photoUrl === "string" &&
      photoUrl.trim().length > 0 &&
      (photoUrl.startsWith("http://") ||
        photoUrl.startsWith("https://") ||
        photoUrl.startsWith("data:image/"));

    if (!hasValidUrl) {
      return {
        ...this.getDefaultAnalysis(),
        is_simulated: true,
        disclaimer:
          SIMULATED_ANALYSIS_DISCLAIMER + " (No valid image URL was provided.)",
      };
    }

    try {
      let base64 = "";
      if (photoUrl.startsWith("data:image/")) {
        base64 = photoUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, "");
      } else {
        const imgRes = await fetch(photoUrl);
        if (!imgRes.ok) throw new Error(`Failed to fetch photo (${imgRes.status})`);
        const buf = Buffer.from(await imgRes.arrayBuffer());
        base64 = buf.toString("base64");
      }

      const { analyzeSkinPhotoVision } = await import("@/lib/sera");
      const vision = await analyzeSkinPhotoVision(base64);

      return {
        skin_type: vision.skin_type || "combination",
        concerns: vision.concerns.length ? vision.concerns : ["uneven_tone"],
        severity_scores: {
          acne: vision.severity_scores.acne ?? 0,
          uneven_tone: vision.severity_scores.uneven_tone ?? 0,
          large_pores: vision.severity_scores.pores ?? 0,
          oiliness: vision.severity_scores.oiliness ?? 0,
          hydration: vision.severity_scores.hydration ?? 0,
        },
        detected_conditions: vision.detected_conditions,
        skin_health_score: vision.overall_score,
        confidence: vision.confidence,
        analysis_timestamp: new Date().toISOString(),
        recommendations: vision.recommendations,
        is_simulated: false,
        disclaimer: VISION_ANALYSIS_DISCLAIMER,
      };
    } catch (error) {
      console.warn("[VirtualDermatologist] vision failed, using demo fallback:", error);
      return {
        skin_type: "combination",
        concerns: ["acne", "uneven_tone", "large_pores"],
        severity_scores: {
          acne: 6,
          uneven_tone: 4,
          large_pores: 5,
          oiliness: 7,
          hydration: 3,
        },
        detected_conditions: ["mild_acne", "post_inflammatory_hyperpigmentation"],
        skin_health_score: 0,
        confidence: 0,
        analysis_timestamp: new Date().toISOString(),
        is_simulated: true,
        disclaimer:
          SIMULATED_ANALYSIS_DISCLAIMER +
          " (Vision model unavailable — set SERA_VISION_MODEL / Ollama.)",
      };
    }
  }

  private generateFindingsFromAnalysis(analysis: PhotoAnalysisResult): string[] {
    const findings = [];

    if (analysis.concerns.includes('acne')) {
      findings.push(`Mild to moderate acne detected with severity score of ${analysis.severity_scores.acne}/10`);
    }

    if (analysis.concerns.includes('uneven_tone')) {
      findings.push(`Uneven skin tone with hyperpigmentation areas (severity: ${analysis.severity_scores.uneven_tone}/10)`);
    }

    if (analysis.concerns.includes('large_pores')) {
      findings.push(`Enlarged pores, particularly in T-zone area (severity: ${analysis.severity_scores.large_pores}/10)`);
    }

    findings.push(`Overall skin health score: ${analysis.skin_health_score}/100`);
    findings.push(`Skin type identified: ${analysis.skin_type}`);

    return findings;
  }

  private generateRecommendationsFromAnalysis(analysis: PhotoAnalysisResult): string[] {
    const recommendations = [];

    // Based on acne
    if (analysis.concerns.includes('acne')) {
      recommendations.push('Use salicylic acid-based cleanser for acne control');
      recommendations.push('Apply benzoyl peroxide spot treatment on active breakouts');
      recommendations.push('Incorporate niacinamide serum to reduce inflammation');
    }

    // Based on uneven tone
    if (analysis.concerns.includes('uneven_tone')) {
      recommendations.push('Use vitamin C serum in the morning for brightening');
      recommendations.push('Apply azelaic acid for hyperpigmentation');
      recommendations.push('Use sunscreen with SPF 50+ daily to prevent darkening');
    }

    // Based on large pores
    if (analysis.concerns.includes('large_pores')) {
      recommendations.push('Use retinol to improve skin texture and reduce pore appearance');
      recommendations.push('Incorporate clay masks once a week for deep cleansing');
      recommendations.push('Use non-comedogenic moisturizers');
    }

    // General recommendations
    recommendations.push('Maintain consistent morning and evening skincare routine');
    recommendations.push('Stay hydrated and maintain a balanced diet');
    recommendations.push('Get 7-8 hours of quality sleep for skin repair');

    return recommendations;
  }

  async saveAnalysisResults(
    userId: string,
    sessionId: string,
    analysis: PhotoAnalysisResult,
    findings: string[],
    recommendations: string[]
  ): Promise<void> {
    const supabase = createSupabaseServerClient();

    try {
      // Save skin analysis
      const skinAnalysis: Partial<SkinAnalysis> = {
        user_id: userId,
        session_id: sessionId,
        analysis_type: 'visual',
        skin_type: analysis.skin_type as SkinAnalysis['skin_type'],
        concerns: analysis.concerns,
        severity_scores: analysis.severity_scores,
        recommendations: this.formatRecommendations(recommendations),
        risk_factors: this.identifyRiskFactors(analysis),
        follow_up_needed: analysis.severity_scores.acne > 6 || analysis.skin_health_score < 60,
        confidence_score: analysis.confidence,
        created_at: new Date().toISOString()
      };

      await supabase.from('skin_analyses').insert(skinAnalysis);
    } catch (error) {
      console.error('Error saving analysis results:', error);
    }
  }

  private formatRecommendations(recommendations: string[]): SkinAnalysis['recommendations'] {
    return recommendations.map((rec, index) => ({
      category: 'product' as const,
      priority: index < 3 ? 'high' as const : 'medium' as const,
      title: rec.split(' ').slice(0, 3).join(' ') + '...',
      description: rec,
      action_steps: [rec],
      timeline: index < 2 ? 'immediate' : '2-4 weeks'
    }));
  }

  private identifyRiskFactors(analysis: { severity_scores: Record<string, number>; skin_health_score?: number }): SkinAnalysis['risk_factors'] {
    const riskFactors = [];

    if (analysis.severity_scores.acne > 7) {
      riskFactors.push({
        factor: 'Severe acne',
        severity: 'high' as const,
        description: 'High risk of scarring and persistent inflammation',
        mitigation: ['Consult dermatologist', 'Avoid picking', 'Use gentle products']
      });
    }

    if ((analysis.skin_health_score ?? 100) < 50) {
      riskFactors.push({
        factor: 'Poor skin health',
        severity: 'medium' as const,
        description: 'Multiple concerns affecting overall skin condition',
        mitigation: ['Comprehensive routine', 'Professional consultation', 'Lifestyle changes']
      });
    }

    return riskFactors;
  }

  async generateComprehensiveConsultation(
    userId: string,
    sessionId: string,
    sessionData: Partial<ConsultationSession>
  ): Promise<{
    analysis: SkinAnalysis;
    treatment_plan: TreatmentPlan;
    lifestyle_recommendations: LifestyleRecommendations;
    follow_up_schedule: FollowUpAppointment[];
  }> {
    try {
      // Perform comprehensive analysis
      const analysis = await this.performComprehensiveAnalysis(userId, sessionData);
      
      // Generate treatment plan
      const treatmentPlan = await this.generateTreatmentPlan(analysis);
      
      // Generate lifestyle recommendations
      const lifestyleRecs = await this.generateLifestyleRecommendations(analysis, sessionData);
      
      // Generate follow-up schedule
      const followUpSchedule = this.generateFollowUpSchedule(analysis);

      return {
        analysis,
        treatment_plan: treatmentPlan,
        lifestyle_recommendations: lifestyleRecs,
        follow_up_schedule: followUpSchedule
      };
    } catch (error) {
      console.error('Error generating comprehensive consultation:', error);
      throw error;
    }
  }

  private async performComprehensiveAnalysis(
    userId: string,
    sessionData: Partial<ConsultationSession>
  ): Promise<SkinAnalysis> {
    // Combine photo analysis, symptom analysis, and lifestyle factors
    const photoAnalysis = sessionData.photos && sessionData.photos.length > 0 
      ? await this.performPhotoAnalysis(sessionData.photos[0].url)
      : this.getDefaultAnalysis();

    const symptomAnalysis = this.analyzeSymptoms(sessionData.symptoms || []);
    const lifestyleAnalysis = sessionData.lifestyle_factors 
      ? this.analyzeLifestyleFactors(sessionData.lifestyle_factors)
      : {};

    // Combine all analyses
    const combinedAnalysis = {
      ...photoAnalysis,
      ...symptomAnalysis,
      ...lifestyleAnalysis
    };

    return {
      id: this.generateId(),
      user_id: userId,
      session_id: sessionData.id || this.generateId(),
      analysis_type: 'comprehensive',
      skin_type: combinedAnalysis.skin_type as SkinAnalysis['skin_type'],
      concerns: combinedAnalysis.concerns,
      severity_scores: combinedAnalysis.severity_scores,
      recommendations: this.formatRecommendations(combinedAnalysis.recommendations || []),
      risk_factors: this.identifyRiskFactors(combinedAnalysis),
      follow_up_needed: combinedAnalysis.severity_scores.acne > 6 || combinedAnalysis.skin_health_score < 60,
      // confidence is 0 while PHOTO_ANALYSIS_IS_SIMULATED is true; update when
      // real inference is integrated and returns a meaningful score.
      confidence_score: combinedAnalysis.confidence ?? 0,
      created_at: new Date().toISOString()
    };
  }

  private analyzeSymptoms(symptoms: ConsultationSession['symptoms']): Partial<PhotoAnalysisResult> & SymptomAnalysis {
    if (!symptoms || symptoms.length === 0) {
      return this.getDefaultAnalysis();
    }

    const severityScores: Record<string, number> = {};
    const concerns: string[] = [];

    symptoms.forEach(symptom => {
      const normalizedSymptom = symptom.symptom.toLowerCase();
      concerns.push(normalizedSymptom);
      severityScores[normalizedSymptom] = symptom.severity * 2; // Convert 1-5 to 2-10 scale
    });

    return {
      concerns,
      severity_scores: {
        ...this.getDefaultSeverityScores(),
        ...severityScores
      }
    };
  }

  private analyzeLifestyleFactors(lifestyle: ConsultationSession['lifestyle_factors']): LifestyleAnalysis {
    if (!lifestyle) {
      return {};
    }

    const impacts: Record<string, number> = {};

    // Stress impact
    if (lifestyle.stress_level >= 4) {
      impacts.stress_impact = lifestyle.stress_level * 2;
    }

    // Sleep impact
    if (lifestyle.sleep_hours < 6) {
      impacts.sleep_deprivation = 8;
    } else if (lifestyle.sleep_hours < 7) {
      impacts.sleep_deprivation = 4;
    }

    // Sun exposure
    if (lifestyle.sun_exposure === 'high') {
      impacts.sun_damage_risk = 7;
    } else if (lifestyle.sun_exposure === 'moderate') {
      impacts.sun_damage_risk = 4;
    }

    return impacts;
  }

  private getDefaultAnalysis(): PhotoAnalysisResult {
    // Returns a neutral baseline used when no photo is available or as a safe
    // fallback. confidence is 0 — this is NOT a real AI confidence score.
    return {
      skin_type: "normal",
      concerns: [],
      severity_scores: this.getDefaultSeverityScores(),
      skin_health_score: 0,  // 0 = undetermined (no real analysis performed)
      confidence: 0,          // 0 = simulated baseline, not real AI output
      analysis_timestamp: new Date().toISOString(),
      is_simulated: true,
      disclaimer: SIMULATED_ANALYSIS_DISCLAIMER,
    };
  }

  private getDefaultSeverityScores(): Record<string, number> {
    return {
      acne: 2,
      uneven_tone: 2,
      large_pores: 2,
      oiliness: 3,
      hydration: 3,
      sensitivity: 2,
      fine_lines: 1,
      dark_spots: 1
    };
  }

  private async generateTreatmentPlan(analysis: SkinAnalysis): Promise<TreatmentPlan> {
    const plan = {
      immediate_actions: [] as string[],
      short_term_goals: [] as string[],
      long_term_goals: [] as string[],
      product_recommendations: [] as string[],
      professional_treatments: [] as string[]
    };

    // Generate based on concerns
    analysis.concerns.forEach(concern => {
      const severity = analysis.severity_scores[concern] || 0;

      switch (concern) {
        case 'acne':
          if (severity > 6) {
            plan.immediate_actions.push('Start prescription-strength acne treatment');
            plan.professional_treatments.push('Consider chemical peel or laser therapy');
          } else {
            plan.immediate_actions.push('Use over-the-counter acne treatment');
          }
          plan.short_term_goals.push('Reduce active breakouts by 50% in 4 weeks');
          break;

        case 'uneven_tone':
          plan.product_recommendations.push('Vitamin C serum for hyperpigmentation');
          plan.short_term_goals.push('Improve skin tone evenness in 8 weeks');
          break;

        case 'large_pores':
          plan.product_recommendations.push('Retinol for pore refinement');
          plan.long_term_goals.push('Reduce pore appearance in 12 weeks');
          break;
      }
    });

    return plan;
  }

  private async generateLifestyleRecommendations(
    analysis: SkinAnalysis,
    sessionData: Partial<ConsultationSession>
  ): Promise<LifestyleRecommendations> {
    const recommendations = {
      diet: [] as string[],
      stress_management: [] as string[],
      sleep: [] as string[],
      exercise: [] as string[],
      sun_protection: [] as string[],
      skincare_routine: [] as string[]
    };

    // Based on analysis
    if (analysis.severity_scores.acne > 5) {
      recommendations.diet.push('Reduce dairy and high-glycemic foods');
      recommendations.diet.push('Increase omega-3 fatty acids intake');
    }

    if (sessionData.lifestyle_factors && sessionData.lifestyle_factors.stress_level >= 4) {
      recommendations.stress_management.push('Practice meditation or yoga');
      recommendations.stress_management.push('Consider stress-reduction techniques');
    }

    if (sessionData.lifestyle_factors && sessionData.lifestyle_factors.sleep_hours < 7) {
      recommendations.sleep.push('Aim for 7-8 hours of quality sleep');
      recommendations.sleep.push('Maintain consistent sleep schedule');
    }

    recommendations.sun_protection.push('Use SPF 50+ sunscreen daily');
    recommendations.sun_protection.push('Reapply sunscreen every 2 hours when outdoors');

    return recommendations;
  }

  private generateFollowUpSchedule(analysis: SkinAnalysis): FollowUpAppointment[] {
    const schedule: FollowUpAppointment[] = [];

    if (analysis.follow_up_needed) {
      schedule.push({
        timeline: '2 weeks',
        purpose: 'Initial progress check',
        type: 'virtual' as const,
        focus_areas: analysis.concerns.slice(0, 2)
      });

      schedule.push({
        timeline: '6 weeks',
        purpose: 'Treatment effectiveness review',
        type: 'virtual' as const,
        focus_areas: analysis.concerns
      });

      schedule.push({
        timeline: '3 months',
        purpose: 'Comprehensive evaluation',
        type: 'in_person' as const,
        focus_areas: ['overall_progress', 'treatment_adjustments']
      });
    } else {
      schedule.push({
        timeline: '1 month',
        purpose: 'Routine check-in',
        type: 'virtual' as const,
        focus_areas: ['routine_adherence', 'product_effectiveness']
      });
    }

    return schedule;
  }

  async getAvailableDermatologists(
    specialization?: string,
    location?: string,
    language?: string
  ): Promise<Dermatologist[]> {
    const supabase = createSupabaseServerClient();

    try {
      let query = supabase
        .from('dermatologists')
        .select('*')
        .eq('verified', true)
        .order('rating', { ascending: false });

      if (specialization) {
        query = query.contains('specializations', [specialization]);
      }

      if (language) {
        query = query.contains('languages', [language]);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching dermatologists:', error);
      return [];
    }
  }

  async bookDermatologistAppointment(
    userId: string,
    dermatologistId: string,
    appointmentData: {
      date: string;
      time: string;
      type: 'virtual' | 'in_person';
      notes?: string;
    }
  ): Promise<any> {
    const supabase = createSupabaseServerClient();

    try {
      // Create consultation session
      const session = await this.startConsultation(userId, 'human_dermatologist', {
        dermatologist_id: dermatologistId,
        scheduled_at: `${appointmentData.date} ${appointmentData.time}`,
        status: 'active',
        notes: appointmentData.notes
      });

      // Create appointment record
      const { data, error } = await supabase
        .from('appointments')
        .insert({
          consultation_session_id: session.id,
          dermatologist_id: dermatologistId,
          user_id: userId,
          date: appointmentData.date,
          time: appointmentData.time,
          type: appointmentData.type,
          status: 'scheduled',
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error booking appointment:', error);
      throw error;
    }
  }

  async getConsultationHistory(userId: string): Promise<ConsultationSession[]> {
    const supabase = createSupabaseServerClient();

    try {
      const { data, error } = await supabase
        .from('consultation_sessions')
        .select(`
          *,
          dermatologist:dermatologists(name, photo_url, specializations),
          skin_analyses(*)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching consultation history:', error);
      return [];
    }
  }

  async generateConsultationReport(
    sessionId: string
  ): Promise<ConsultationReport> {
    const supabase = createSupabaseServerClient();

    try {
      const { data: session } = await supabase
        .from('consultation_sessions')
        .select('*')
        .eq('id', sessionId)
        .single();

      if (!session) {
        throw new Error('Consultation session not found');
      }

      const { data: analyses } = await supabase
        .from('skin_analyses')
        .select('*')
        .eq('session_id', sessionId);

      // Generate comprehensive report
      const report = {
        summary: {
          consultation_date: session.created_at,
          consultation_type: session.type,
          duration: session.duration_minutes,
          primary_concerns: session.symptoms?.map((s: { symptom: string }) => s.symptom) || [],
          overall_skin_health: analyses?.[0]?.confidence_score || 0
        },
        analysis: analyses?.[0] || null,
        recommendations: analyses?.[0]?.recommendations || [],
        progress_tracking: {
          initial_state: analyses?.[0] || null,
          follow_up_appointments: session.follow_up_appointments || [],
          next_review_date: this.calculateNextReviewDate(analyses?.[0])
        }
      };

      return report;
    } catch (error) {
      console.error('Error generating consultation report:', error);
      throw error;
    }
  }

  private calculateNextReviewDate(analysis: SkinAnalysis | null): string {
    if (!analysis || !analysis.follow_up_needed) {
      const nextDate = new Date();
      nextDate.setMonth(nextDate.getMonth() + 3);
      return nextDate.toISOString();
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 14);
    return nextDate.toISOString();
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default VirtualDermatologist;
