"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Camera, Upload, Calendar, TrendingUp, Eye, X, Trash2, RefreshCw } from "lucide-react";

interface SkinPhoto {
  id: string;
  photo_url: string;
  captured_at: string;
  analysis_result?: {
    skin_type: string;
    concerns: string[];
    hydration_score: number | null;
    texture_score: number | null;
    evenness_score: number | null;
    overall_score: number | null;
    notes?: string[];
    is_simulated?: boolean;
    source?: string;
    disclaimer?: string;
  };
  is_public: boolean;
}

interface ProgressData {
  total_photos: number;
  streak_days: number;
  average_scores: {
    hydration: number;
    texture: number;
    evenness: number;
    overall: number;
  };
  improvement_trend: number; // percentage change
}

export default function ProgressTrackerPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [photos, setPhotos] = useState<SkinPhoto[]>([]);
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [photoToDelete, setPhotoToDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [reanalyzing, setReanalyzing] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/pro');
      return;
    }

    if (user) {
      fetchData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router]);

  const fetchData = async () => {
    try {
      // Check if user is Pro via API
      const profileResponse = await fetch('/api/user/profile');
      if (!profileResponse.ok) {
        setIsPro(false);
        router.push('/pro');
        return;
      }
      
      const profileData = await profileResponse.json();
      if (!profileData.profile?.is_pro) {
        setIsPro(false);
        router.push('/pro');
        return;
      }

      setIsPro(true);

      const [photosResponse, progressResponse] = await Promise.all([
        fetch('/api/user/progress/photos'),
        fetch('/api/user/progress/stats')
      ]);

      if (photosResponse.ok) {
        const photosData = await photosResponse.json();
        setPhotos(photosData.photos || []);
      }

      if (progressResponse.ok) {
        const progressData = await progressResponse.json();
        setProgressData(progressData.progress);
      }

    } catch (error) {
      console.error('Error fetching progress data:', error);
      setError('Failed to load progress data');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type and size
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file');
        return;
      }

      if (file.size > 10 * 1024 * 1024) { // 10MB limit
        setError('Image size should be less than 10MB');
        return;
      }

      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const formData = new FormData();
      formData.append('photo', selectedFile);

      const response = await fetch('/api/user/progress/photos', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to upload photo');
      }

      setSuccess('Photo uploaded successfully! Analysis in progress...');
      setSelectedFile(null);
      setPreviewUrl(null);
      
      // Refresh data
      await fetchData();

    } catch (error) {
      setError(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (photoId: string) => {
    setDeleting(photoId);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/user/progress/photos?id=${photoId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete photo');
      }

      setSuccess('Photo deleted successfully.');
      setPhotoToDelete(null);
      
      // Refresh data
      await fetchData();

    } catch (error) {
      setError(error instanceof Error ? error.message : 'Delete failed');
    } finally {
      setDeleting(null);
    }
  };

  const handleReanalyze = async (photoId: string) => {
    setReanalyzing(photoId);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/user/progress/photos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: photoId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Re-analyze failed");
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, ...data.photo } : p))
      );
      const simulated = data.photo?.analysis_result?.is_simulated;
      setSuccess(
        simulated
          ? "Quality check refreshed. Configure SERA_VISION_MODEL (e.g. llava) for skin scores."
          : "Vision analysis updated."
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "Re-analyze failed");
    } finally {
      setReanalyzing(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-sage-dark";
    if (score >= 60) return "text-gold";
    return "text-rose";
  };

  const hasSkinScores = (analysis?: SkinPhoto["analysis_result"]) =>
    typeof analysis?.overall_score === "number";

  const formatScore = (score: number | null | undefined) =>
    typeof score === "number" ? `${score}%` : "—";


  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading progress tracker…</p>
        </div>
      </div>
    );
  }

  if (!isPro && !loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="bg-rose-light border border-rose/40 rounded-card p-8 max-w-md mx-6">
          <h2 className="font-display text-2xl text-charcoal mb-4">
            Pro Feature Required
          </h2>
          <p className="text-muted mb-6">
            The skin photo progress tracker is available exclusively for Glow Pro subscribers.
          </p>
          <Link
            href="/pro"
            className="inline-flex items-center justify-center w-full rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
          >
            Upgrade to Pro
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display text-4xl text-charcoal mb-2">
            Skin Progress Tracker
          </h1>
          <p className="text-muted">
            Track your skin journey with AI-powered photo analysis and progress insights.
          </p>
        </div>

        {/* Progress Overview */}
        {progressData && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <div className="bg-white rounded-card border border-rose-light p-6 text-center">
              <Camera className="w-8 h-8 text-rose mx-auto mb-2" />
              <div className="text-2xl font-bold text-charcoal">{progressData.total_photos}</div>
              <div className="text-sm text-muted">Total Photos</div>
            </div>
            
            <div className="bg-white rounded-card border border-rose-light p-6 text-center">
              <Calendar className="w-8 h-8 text-sage mx-auto mb-2" />
              <div className="text-2xl font-bold text-charcoal">{progressData.streak_days}</div>
              <div className="text-sm text-muted">Day Streak</div>
            </div>
            
            <div className="bg-white rounded-card border border-rose-light p-6 text-center">
              <TrendingUp className="w-8 h-8 text-gold mx-auto mb-2" />
              <div className="text-2xl font-bold text-charcoal">
                {progressData.improvement_trend > 0 ? '+' : ''}{progressData.improvement_trend}%
              </div>
              <div className="text-sm text-muted">Improvement</div>
            </div>
            
            <div className="bg-white rounded-card border border-rose-light p-6 text-center">
              <Eye className="w-8 h-8 text-rose mx-auto mb-2" />
              <div className="text-2xl font-bold text-charcoal">
                {progressData.average_scores.overall}
              </div>
              <div className="text-sm text-muted">Avg Score</div>
            </div>
          </div>
        )}

        {/* Upload Section */}
        <div className="bg-white rounded-card border border-rose-light p-8 mb-8">
          <h2 className="font-display text-2xl text-charcoal mb-4">Upload New Photo</h2>
          
          {!previewUrl ? (
            <div className="border-2 border-dashed border-rose-light rounded-card p-8 text-center">
              <Camera className="w-12 h-12 text-rose mx-auto mb-4" />
              <p className="text-charcoal mb-2">Take a photo or upload an image</p>
              <p className="text-sm text-muted mb-4">
                For best results, use natural lighting and capture your face clearly
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                id="photo-upload"
              />
              <label htmlFor="photo-upload">
                <Button className="cursor-pointer">
                  <Upload className="w-4 h-4 mr-2" />
                  Select Photo
                </Button>
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <Image
                  src={previewUrl!}
                  alt="Preview"
                  width={448}
                  height={280}
                  unoptimized
                  className="w-full max-w-md mx-auto rounded-card object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setPreviewUrl(null);
                  }}
                  className="absolute top-2 right-2 bg-white rounded-full p-2 shadow-md"
                >
                  <X className="w-4 h-4 text-rose" />
                </button>
              </div>
              
              <div className="flex justify-center space-x-4">
                <Button onClick={handleUpload} disabled={uploading}>
                  {uploading ? 'Analyzing...' : 'Upload & Analyze'}
                </Button>
                <Button variant="outline" onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl(null);
                }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Messages */}
        {error && (
          <div className="bg-rose-light border border-rose/40 rounded-card p-4 mb-6">
            <p className="text-rose-dark">{error}</p>
          </div>
        )}

        {success && (
          <div className="bg-sage-light border border-sage/40 rounded-card p-4 mb-6">
            <p className="text-sage">{success}</p>
          </div>
        )}

        {/* Photo Gallery */}
        <div className="bg-white rounded-card border border-rose-light p-8">
          <h2 className="font-display text-2xl text-charcoal mb-6">Photo History</h2>
          
          {photos.length === 0 ? (
            <div className="text-center py-8">
              <Camera className="w-12 h-12 text-rose mx-auto mb-4" />
              <p className="text-muted mb-4">
                No photos yet. Start tracking your progress by uploading your first photo!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {photos.map((photo) => (
                <div key={photo.id} className="border border-rose-light rounded-card overflow-hidden">
                  <div className="relative">
                    <Image
                      src={photo.photo_url}
                      alt="Skin photo"
                      width={400}
                      height={192}
                      className="w-full h-48 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoToDelete(photo.id)}
                      className="absolute top-2 right-2 bg-white/80 hover:bg-white text-rose rounded-full p-2 shadow-md transition-colors"
                      title="Delete photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="p-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm text-muted">
                        {formatDate(photo.captured_at)}
                      </span>
                      {hasSkinScores(photo.analysis_result) ? (
                        <span
                          className={`text-sm font-medium ${getScoreColor(
                            photo.analysis_result!.overall_score as number
                          )}`}
                        >
                          Score: {photo.analysis_result!.overall_score}
                        </span>
                      ) : photo.analysis_result ? (
                        <span className="text-xs font-medium text-muted">
                          Quality check
                        </span>
                      ) : null}
                    </div>

                    {hasSkinScores(photo.analysis_result) ? (
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted">Hydration</span>
                          <span
                            className={getScoreColor(
                              photo.analysis_result!.hydration_score as number
                            )}
                          >
                            {formatScore(photo.analysis_result!.hydration_score)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted">Texture</span>
                          <span
                            className={getScoreColor(
                              photo.analysis_result!.texture_score as number
                            )}
                          >
                            {formatScore(photo.analysis_result!.texture_score)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted">Evenness</span>
                          <span
                            className={getScoreColor(
                              photo.analysis_result!.evenness_score as number
                            )}
                          >
                            {formatScore(photo.analysis_result!.evenness_score)}
                          </span>
                        </div>
                      </div>
                    ) : photo.analysis_result ? (
                      <div className="space-y-2">
                        <p className="text-sm text-muted">
                          Skin scores unavailable — vision model not configured.
                        </p>
                        {photo.analysis_result.concerns?.length > 0 && (
                          <p className="text-xs text-rose-dark">
                            Flags: {photo.analysis_result.concerns.join(", ")}
                          </p>
                        )}
                        {photo.analysis_result.notes?.[0] && (
                          <p className="text-xs text-muted">
                            {photo.analysis_result.notes[0]}
                          </p>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-1 inline-flex items-center gap-1"
                          disabled={reanalyzing === photo.id}
                          onClick={() => void handleReanalyze(photo.id)}
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${reanalyzing === photo.id ? "animate-spin" : ""}`}
                          />
                          {reanalyzing === photo.id ? "Re-analyzing…" : "Re-analyze"}
                        </Button>
                      </div>
                    ) : (
                      <p className="text-sm text-muted">Analysis in progress…</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {photoToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 backdrop-blur-sm">
          <div className="bg-white border border-rose-light rounded-card p-6 max-w-sm mx-6 shadow-xl animate-fade-up">
            <h3 className="font-display text-xl text-charcoal mb-2">Delete Progress Photo?</h3>
            <p className="text-sm text-muted mb-6">
              This will permanently delete this progress photo and its AI analysis from both storage and database. This action cannot be undone.
            </p>
            <div className="flex space-x-4">
              <Button 
                onClick={() => handleDelete(photoToDelete)} 
                disabled={deleting !== null}
                className="flex-1 bg-rose hover:bg-rose-dark"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setPhotoToDelete(null)}
                disabled={deleting !== null}
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
