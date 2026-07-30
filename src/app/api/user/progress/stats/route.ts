export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface SkinPhotoRecord {
  captured_at: string;
  analysis_result?: {
    hydration_score: number;
    texture_score: number;
    evenness_score: number;
    overall_score: number;
  } | null;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Check if user is Pro
    const { data: userProfile } = await supabase
      .from('users')
      .select('is_pro')
      .eq('id', user.id)
      .single();

    if (!userProfile?.is_pro) {
      return NextResponse.json(
        { error: "Pro subscription required" },
        { status: 403 }
      );
    }

    // Get all user's skin photos with analysis
    const { data: photos, error: photosError } = await supabase
      .from('skin_photos')
      .select('captured_at, analysis_result')
      .eq('user_id', user.id)
      .not('analysis_result', 'is', null)
      .order('captured_at', { ascending: true });

    if (photosError) {
      throw photosError;
    }

    if (!photos || photos.length === 0) {
      return NextResponse.json({
        success: true,
        progress: {
          total_photos: 0,
          streak_days: 0,
          average_scores: {
            hydration: 0,
            texture: 0,
            evenness: 0,
            overall: 0,
          },
          improvement_trend: 0,
        }
      });
    }

    // Calculate progress metrics
    const totalPhotos = photos.length;
    
    // Calculate streak days
    const streakDays = calculateStreakDays(photos);
    
    // Calculate average scores
    const averageScores = calculateAverageScores(photos);
    
    // Calculate improvement trend (compare first vs last 30% of photos)
    const improvementTrend = calculateImprovementTrend(photos);

    return NextResponse.json({
      success: true,
      progress: {
        total_photos: totalPhotos,
        streak_days: streakDays,
        average_scores: averageScores,
        improvement_trend: improvementTrend,
      }
    });

  } catch (error) {
    console.error('Error fetching progress stats:', error);
    return NextResponse.json(
      { error: "Failed to fetch progress stats" },
      { status: 500 }
    );
  }
}

function calculateStreakDays(photos: SkinPhotoRecord[]): number {
  if (!photos || photos.length === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  let streak = 0;
  let currentDate = new Date(today);
  
  // Check backwards from today
  for (let i = 0; i < 365; i++) { // Check up to a year
    const photoExists = photos.some(photo => {
      const photoDate = new Date(photo.captured_at);
      photoDate.setHours(0, 0, 0, 0);
      return photoDate.getTime() === currentDate.getTime();
    });
    
    if (photoExists) {
      streak++;
      currentDate.setDate(currentDate.getDate() - 1);
    } else {
      break;
    }
  }
  
  return streak;
}

function calculateAverageScores(photos: SkinPhotoRecord[]): {
  hydration: number;
  texture: number;
  evenness: number;
  overall: number;
} {
  if (!photos || photos.length === 0) {
    return { hydration: 0, texture: 0, evenness: 0, overall: 0 };
  }

  const scores = photos.reduce(
    (acc, photo) => {
      const analysis = photo.analysis_result;
      if (
        analysis &&
        typeof analysis.overall_score === "number" &&
        !Number.isNaN(analysis.overall_score)
      ) {
        acc.hydration += analysis.hydration_score || 0;
        acc.texture += analysis.texture_score || 0;
        acc.evenness += analysis.evenness_score || 0;
        acc.overall += analysis.overall_score || 0;
        acc.count++;
      }
      return acc;
    },
    { hydration: 0, texture: 0, evenness: 0, overall: 0, count: 0 }
  );

  const count = scores.count || 1;
  return {
    hydration: Math.round(scores.hydration / count),
    texture: Math.round(scores.texture / count),
    evenness: Math.round(scores.evenness / count),
    overall: Math.round(scores.overall / count),
  };
}

function calculateImprovementTrend(photos: SkinPhotoRecord[]): number {
  if (!photos || photos.length < 2) return 0;

  const count = photos.length;
  const firstThirdCount = Math.ceil(count / 3);
  const lastThirdCount = Math.ceil(count / 3);

  // Calculate average of first third
  const firstThird = photos.slice(0, firstThirdCount);
  const firstAvg = calculateAverageScores(firstThird);

  // Calculate average of last third
  const lastThird = photos.slice(-lastThirdCount);
  const lastAvg = calculateAverageScores(lastThird);

  // Calculate improvement percentage
  const improvement = ((lastAvg.overall - firstAvg.overall) / firstAvg.overall) * 100;
  
  return Math.round(improvement);
}

