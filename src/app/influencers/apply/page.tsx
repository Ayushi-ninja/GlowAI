"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { CheckCircle, AlertCircle, Camera, Video, Music } from "lucide-react";

interface ApplicationData {
  handle: string;
  platform: string;
  follower_count: number;
  instagram_url?: string;
  youtube_url?: string;
  tiktok_url?: string;
  bio: string;
  content_focus: string[];
  audience_demographics: {
    age_range: string;
    gender_split: string;
    location: string;
  };
  collaboration_interests: string[];
  contact_email: string;
  why_glowai: string;
}

export default function InfluencerApplyPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<ApplicationData>({
    handle: '',
    platform: 'instagram',
    follower_count: 0,
    instagram_url: '',
    youtube_url: '',
    tiktok_url: '',
    bio: '',
    content_focus: [],
    audience_demographics: {
      age_range: '',
      gender_split: '',
      location: '',
    },
    collaboration_interests: [],
    contact_email: user?.email || '',
    why_glowai: '',
  });

  const contentFocusOptions = [
    'Skincare Routines',
    'Product Reviews',
    'Ingredient Education',
    'Skin Concerns',
    'DIY Skincare',
    'Beauty Tips',
    'Lifestyle Content',
    'Makeup + Skincare',
  ];

  const collaborationOptions = [
    'Product Reviews',
    'Sponsored Posts',
    'Affiliate Partnerships',
    'Brand Ambassador',
    'Guest Posts',
    'Video Content',
    'Live Sessions',
    'Giveaways',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/influencers/apply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit application');
      }

      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const updateFormData = (field: keyof ApplicationData, value: ApplicationData[keyof ApplicationData]) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const updateDemographics = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      audience_demographics: {
        ...prev.audience_demographics,
        [field]: value,
      },
    }));
  };

  const toggleArrayField = (field: 'content_focus' | 'collaboration_interests', value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter(item => item !== value)
        : [...prev[field], value],
    }));
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4"></div>
          <p className="text-muted">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    router.push('/');
    return null;
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="bg-white rounded-card border border-rose-light p-8 max-w-md mx-6 text-center">
          <CheckCircle className="w-16 h-16 text-sage mx-auto mb-4" />
          <h2 className="font-display text-2xl text-charcoal mb-4">
            Application Submitted!
          </h2>
          <p className="text-muted mb-6">
            Thank you for your interest in partnering with GlowAI! Our team will review your application within 3-5 business days and get back to you via email.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display text-4xl text-charcoal mb-2">
            GlowAI Influencer Program
          </h1>
          <p className="text-muted">
            Partner with us to bring personalized skincare to your audience while earning commissions on every recommendation.
          </p>
        </div>

        {/* Benefits */}
        <div className="bg-white rounded-card border border-rose-light p-6 mb-8">
          <h2 className="font-display text-xl text-charcoal mb-4">Why Partner with GlowAI?</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="w-12 h-12 bg-rose rounded-full mx-auto mb-2 flex items-center justify-center">
                <span className="text-inverse font-bold">₹</span>
              </div>
              <h3 className="font-medium text-charcoal mb-1">Earn Commissions</h3>
              <p className="text-sm text-muted">15-20% commission on all sales through your storefront</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-sage rounded-full mx-auto mb-2 flex items-center justify-center">
                <span className="text-inverse font-bold">AI</span>
              </div>
              <h3 className="font-medium text-charcoal mb-1">AI-Powered Content</h3>
              <p className="text-sm text-muted">Personalized routines for your audience</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-gold rounded-full mx-auto mb-2 flex items-center justify-center">
                <span className="text-inverse font-bold">✓</span>
              </div>
              <h3 className="font-medium text-charcoal mb-1">Verified Partner</h3>
              <p className="text-sm text-muted">Official GlowAI verification badge</p>
            </div>
          </div>
        </div>

        {/* Application Form */}
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Basic Info */}
          <div className="bg-white rounded-card border border-rose-light p-6">
            <h2 className="font-display text-xl text-charcoal mb-4">Basic Information</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Social Media Handle *
                </label>
                <input
                  type="text"
                  value={formData.handle}
                  onChange={(e) => updateFormData('handle', e.target.value)}
                  placeholder="@yourhandle"
                  className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Primary Platform *
                </label>
                <select
                  value={formData.platform}
                  onChange={(e) => updateFormData('platform', e.target.value)}
                  className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                  required
                >
                  <option value="instagram">Instagram</option>
                  <option value="youtube">YouTube</option>
                  <option value="tiktok">TikTok</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Follower Count *
                </label>
                <input
                  type="number"
                  value={formData.follower_count}
                  onChange={(e) => updateFormData('follower_count', parseInt(e.target.value) || 0)}
                  placeholder="10000"
                  className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Contact Email *
                </label>
                <input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => updateFormData('contact_email', e.target.value)}
                  className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                  required
                />
              </div>
            </div>

            {/* Social URLs */}
            <div className="mt-4 space-y-3">
              <div className="flex items-center space-x-2">
                <Camera className="w-4 h-4 text-rose" />
                <input
                  type="url"
                  value={formData.instagram_url}
                  onChange={(e) => updateFormData('instagram_url', e.target.value)}
                  placeholder="Instagram URL"
                  className="flex-1 px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                />
              </div>
              <div className="flex items-center space-x-2">
                <Video className="w-4 h-4 text-rose" />
                <input
                  type="url"
                  value={formData.youtube_url}
                  onChange={(e) => updateFormData('youtube_url', e.target.value)}
                  placeholder="YouTube URL"
                  className="flex-1 px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                />
              </div>
              <div className="flex items-center space-x-2">
                <Music className="w-4 h-4 text-rose" />
                <input
                  type="url"
                  value={formData.tiktok_url}
                  onChange={(e) => updateFormData('tiktok_url', e.target.value)}
                  placeholder="TikTok URL"
                  className="flex-1 px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                />
              </div>
            </div>
          </div>

          {/* Bio & Content Focus */}
          <div className="bg-white rounded-card border border-rose-light p-6">
            <h2 className="font-display text-xl text-charcoal mb-4">Content & Audience</h2>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-charcoal mb-2">
                Bio *
              </label>
              <textarea
                value={formData.bio}
                onChange={(e) => updateFormData('bio', e.target.value)}
                placeholder="Tell us about yourself and your content..."
                rows={3}
                className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose resize-none"
                required
              />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-charcoal mb-2">
                Content Focus * (Select all that apply)
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {contentFocusOptions.map((option) => (
                  <label key={option} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={formData.content_focus.includes(option)}
                      onChange={() => toggleArrayField('content_focus', option)}
                      className="text-rose focus:ring-rose"
                    />
                    <span className="text-sm text-charcoal">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Audience Demographics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Audience Age Range
                </label>
                <input
                  type="text"
                  value={formData.audience_demographics.age_range}
                  onChange={(e) => updateDemographics('age_range', e.target.value)}
                  placeholder="18-34"
                  className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Gender Split
                </label>
                <input
                  type="text"
                  value={formData.audience_demographics.gender_split}
                  onChange={(e) => updateDemographics('gender_split', e.target.value)}
                  placeholder="70% Female, 30% Male"
                  className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Primary Location
                </label>
                <input
                  type="text"
                  value={formData.audience_demographics.location}
                  onChange={(e) => updateDemographics('location', e.target.value)}
                  placeholder="India"
                  className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose"
                />
              </div>
            </div>
          </div>

          {/* Collaboration Interests */}
          <div className="bg-white rounded-card border border-rose-light p-6">
            <h2 className="font-display text-xl text-charcoal mb-4">Partnership Interests</h2>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-charcoal mb-2">
                Interested Collaborations * (Select all that apply)
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {collaborationOptions.map((option) => (
                  <label key={option} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={formData.collaboration_interests.includes(option)}
                      onChange={() => toggleArrayField('collaboration_interests', option)}
                      className="text-rose focus:ring-rose"
                    />
                    <span className="text-sm text-charcoal">{option}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">
                Why do you want to partner with GlowAI? *
              </label>
              <textarea
                value={formData.why_glowai}
                onChange={(e) => updateFormData('why_glowai', e.target.value)}
                placeholder="Tell us why you're excited about GlowAI and how you envision working together..."
                rows={3}
                className="w-full px-4 py-2 border border-rose-light rounded-card focus:outline-none focus:ring-2 focus:ring-rose resize-none"
                required
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="bg-rose-light border border-rose rounded-card p-4">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-5 h-5 text-rose" />
                <p className="text-rose">{error}</p>
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex justify-center">
            <Button
              type="submit"
              disabled={loading}
              size="lg"
              className="px-8"
            >
              {loading ? 'Submitting...' : 'Submit Application'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
