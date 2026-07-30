"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { CheckCircle, Circle, ArrowRight, Users, Star, TrendingUp, Award, Shield, Target, Lightbulb, Rocket } from "lucide-react";

interface OnboardingStep {
  id: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  completed: boolean;
  content: React.ReactNode;
}

export default function InfluencerOnboardingPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [isVerified, setIsVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [storefrontSlug, setStorefrontSlug] = useState<string | null>(null);

  const onboardingSteps: OnboardingStep[] = [
    {
      id: 0,
      title: "Welcome to GlowAI Influencer Program",
      description: "Let's get your influencer journey started with our comprehensive onboarding process.",
      icon: <Rocket className="w-6 h-6" />,
      completed: completedSteps.includes(0),
      content: (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-rose to-rose-dark text-inverse rounded-xl p-6">
            <h3 className="font-display text-xl mb-2">Your Journey Starts Here!</h3>
            <p className="text-inverse/90">
              Join our community of 50+ verified influencers and start monetizing your skincare content.
            </p>
            <div className="flex items-center space-x-4 mt-4">
              <div className="text-center">
                <div className="text-2xl font-bold">15-20%</div>
                <div className="text-sm text-inverse/80">Commission Rate</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">50+</div>
                <div className="text-sm text-inverse/80">Active Influencers</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">2.5M+</div>
                <div className="text-sm text-inverse/80">Total Reach</div>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-xl border border-rose-light p-6">
            <h4 className="font-medium text-charcoal mb-4">What You&apos;ll Achieve:</h4>
            <ul className="space-y-3">
              <li className="flex items-start space-x-3">
                <CheckCircle className="w-5 h-5 text-sage flex-shrink-0 mt-0.5" />
                <span className="text-charcoal">Professional storefront with custom URL</span>
              </li>
              <li className="flex items-start space-x-3">
                <CheckCircle className="w-5 h-5 text-sage flex-shrink-0 mt-0.5" />
                <span className="text-charcoal">Real-time commission tracking and analytics</span>
              </li>
              <li className="flex items-start space-x-3">
                <CheckCircle className="w-5 h-5 text-sage flex-shrink-0 mt-0.5" />
                <span className="text-charcoal">Access to exclusive brand partnerships</span>
              </li>
              <li className="flex items-start space-x-3">
                <CheckCircle className="w-5 h-5 text-sage flex-shrink-0 mt-0.5" />
                <span className="text-charcoal">Priority support and early feature access</span>
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 1,
      title: "Complete Your Profile",
      description: "Set up your influencer profile with essential information and preferences.",
      icon: <Users className="w-6 h-6" />,
      completed: completedSteps.includes(1),
      content: (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-rose-light p-6">
            <h4 className="font-medium text-charcoal mb-4">Profile Checklist</h4>
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <CheckCircle className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Basic Information</div>
                  <div className="text-sm text-muted">Name, bio, profile picture</div>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-rose-light flex items-center justify-center">
                  <Circle className="w-4 h-4 text-rose" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Social Media Links</div>
                  <div className="text-sm text-muted">Instagram, YouTube, TikTok profiles</div>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-rose-light flex items-center justify-center">
                  <Circle className="w-4 h-4 text-rose" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Audience Demographics</div>
                  <div className="text-sm text-muted">Age range, gender split, location</div>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-rose-light flex items-center justify-center">
                  <Circle className="w-4 h-4 text-rose" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Content Preferences</div>
                  <div className="text-sm text-muted">Preferred content types and frequency</div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-cream rounded-xl p-6">
            <h4 className="font-medium text-charcoal mb-4">Quick Actions</h4>
            <div className="space-y-3">
              <Link
                href="/influencers/profile"
                className="inline-flex w-full items-center justify-start rounded-full border border-rose px-4 py-2 text-sm text-rose hover:bg-rose-light transition-colors"
              >
                <Users className="w-4 h-4 mr-2" />
                Edit Profile Information
              </Link>
              <Link
                href="/influencers/social"
                className="inline-flex w-full items-center justify-start rounded-full border border-rose px-4 py-2 text-sm text-rose hover:bg-rose-light transition-colors"
              >
                <Target className="w-4 h-4 mr-2" />
                Connect Social Media
              </Link>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 2,
      title: "Create Your Storefront",
      description: "Set up your personalized storefront to showcase your content and earn commissions.",
      icon: <Star className="w-6 h-6" />,
      completed: completedSteps.includes(2),
      content: (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-rose-light p-6">
            <h4 className="font-medium text-charcoal mb-4">Storefront Features</h4>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <Star className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Custom URL</div>
                  <div className="text-sm text-muted">Yourname.glowai.com</div>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <Award className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Featured Content</div>
                  <div className="text-sm text-muted">Showcase your best routines and posts</div>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Commission Tracking</div>
                  <div className="text-sm text-muted">Real-time earnings and performance</div>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <Shield className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Verification Badge</div>
                  <div className="text-sm text-muted">Build trust with verified status</div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-cream rounded-xl p-6">
            <h4 className="font-medium text-charcoal mb-4">Next Steps</h4>
            <p className="text-muted mb-4">
              Your storefront is live at your custom GlowAI URL once your profile
              has a slug. Customize content from your dashboard anytime.
            </p>
            <Link
              href={storefrontSlug ? `/${storefrontSlug}` : "/influencers/dashboard"}
              className="inline-flex items-center justify-center w-full rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
            >
              {storefrontSlug ? "Preview storefront" : "Open influencer dashboard"}
            </Link>
          </div>
        </div>
      )
    },
    {
      id: 3,
      title: "Learn the Platform",
      description: "Master the GlowAI platform features and best practices for maximum success.",
      icon: <Lightbulb className="w-6 h-6" />,
      completed: completedSteps.includes(3),
      content: (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-rose-light p-6">
            <h4 className="font-medium text-charcoal mb-4">Essential Training</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-cream rounded-lg p-4">
                <h5 className="font-medium text-charcoal mb-2">Product Recommendations</h5>
                <p className="text-sm text-muted">Learn how to recommend products effectively and earn commissions</p>
              </div>
              <div className="bg-cream rounded-lg p-4">
                <h5 className="font-medium text-charcoal mb-2">Content Creation</h5>
                <p className="text-sm text-muted">Tips for creating engaging skincare content</p>
              </div>
              <div className="bg-cream rounded-lg p-4">
                <h5 className="font-medium text-charcoal mb-2">Community Building</h5>
                <p className="text-sm text-muted">Grow your audience and engagement</p>
              </div>
              <div className="bg-cream rounded-lg p-4">
                <h5 className="font-medium text-charcoal mb-2">Analytics</h5>
                <p className="text-sm text-muted">Understand your performance metrics</p>
              </div>
            </div>
          </div>
          
          <div className="bg-gradient-to-r from-rose to-rose-dark text-inverse rounded-xl p-6">
            <h4 className="font-display text-xl mb-2">Pro Tips for Success</h4>
            <ul className="space-y-2 text-inverse/90">
              <li className="flex items-start space-x-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>Post consistently (3-5 times per week)</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>Share your genuine skincare journey</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>Engage with your audience regularly</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>Use GlowAI tools to create valuable content</span>
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 4,
      title: "Get Verified",
      description: "Complete the verification process to unlock premium features and build trust.",
      icon: <Shield className="w-6 h-6" />,
      completed: completedSteps.includes(4),
      content: (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-rose-light p-6">
            <h4 className="font-medium text-charcoal mb-4">Verification Benefits</h4>
            <div className="space-y-3">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <Shield className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Verified Badge</div>
                  <div className="text-sm text-muted">Blue checkmark on your profile</div>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <Star className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Higher Commission Rates</div>
                  <div className="text-sm text-muted">Earn 20% instead of 15%</div>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Priority Support</div>
                  <div className="text-sm text-muted">Get help faster</div>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-full bg-sage-light flex items-center justify-center">
                  <Award className="w-4 h-4 text-sage" />
                </div>
                <div>
                  <div className="font-medium text-charcoal">Brand Partnerships</div>
                  <div className="text-sm text-muted">Access to exclusive opportunities</div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-cream rounded-xl p-6">
            <h4 className="font-medium text-charcoal mb-4">Verification Requirements</h4>
            <div className="space-y-2 text-charcoal">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-sage" />
                <span>Complete profile with social media links</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-sage" />
                <span>Minimum 10,000 followers on primary platform</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-sage" />
                <span>Active engagement (3%+ rate)</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-sage" />
                <span>Quality skincare content</span>
              </div>
            </div>
            
            <Link
              href="/influencers/verify"
              className="mt-4 inline-flex items-center justify-center w-full rounded-full bg-rose px-6 py-3 text-sm text-inverse hover:bg-rose-dark transition-colors"
            >
              Apply for Verification
            </Link>
          </div>
        </div>
      )
    }
  ];

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/influencers/apply');
      return;
    }

    if (user) {
      checkVerificationStatus();
    }
  }, [user, authLoading, router]);

  const checkVerificationStatus = async () => {
    try {
      const response = await fetch("/api/influencers/profile");
      if (response.ok) {
        const data = await response.json();
        setIsVerified(!!data.profile?.verified);
        if (data.profile?.storefront_slug) {
          setStorefrontSlug(data.profile.storefront_slug);
        }

        if (data.profile) {
          const completed: number[] = [];
          if (data.profile.handle || data.profile.bio) completed.push(1);
          if (data.profile.storefront_slug) completed.push(2);
          if (data.profile.verified) completed.push(4);
          setCompletedSteps(completed);
        }
      }
    } catch (error) {
      console.error("Error checking verification status:", error);
    }
  };

  const handleStepComplete = (stepId: number) => {
    if (!completedSteps.includes(stepId)) {
      setCompletedSteps([...completedSteps, stepId]);
    }
  };

  const handleNext = () => {
    if (currentStep < onboardingSteps.length - 1) {
      setCurrentStep(currentStep + 1);
      handleStepComplete(currentStep);
    } else {
      // Complete onboarding
      completeOnboarding();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const completeOnboarding = () => {
    setLoading(true);
    // Save onboarding completion
    setTimeout(() => {
      router.push('/influencers/dashboard');
    }, 1000);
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
    return null;
  }

  const currentStepData = onboardingSteps[currentStep];
  const progress = ((completedSteps.length + 1) / onboardingSteps.length) * 100;

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="font-display text-3xl text-charcoal">
              Influencer Onboarding
            </h1>
            <Link
              href="/influencers/dashboard"
              className="inline-flex items-center justify-center rounded-full border border-rose px-4 py-2 text-sm text-rose hover:bg-rose-light transition-colors"
            >
              Skip for Now
            </Link>
          </div>
          
          {/* Progress Bar */}
          <div className="bg-white rounded-card border border-rose-light p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted">Progress</span>
              <span className="text-sm text-charcoal font-medium">
                {completedSteps.length + 1} of {onboardingSteps.length}
              </span>
            </div>
            <div className="w-full bg-rose-light rounded-full h-2">
              <div 
                className="bg-rose h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Step Navigation */}
        <div className="flex items-center justify-center mb-8">
          {onboardingSteps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  index === currentStep
                    ? 'bg-rose text-inverse'
                    : completedSteps.includes(step.id)
                    ? 'bg-sage text-inverse'
                    : 'bg-white border-2 border-rose-light text-muted'
                }`}
              >
                {completedSteps.includes(step.id) ? (
                  <CheckCircle className="w-5 h-5" />
                ) : (
                  <span className="text-sm font-medium">{index + 1}</span>
                )}
              </div>
              {index < onboardingSteps.length - 1 && (
                <div className={`w-16 h-0.5 ${
                  completedSteps.includes(step.id) ? 'bg-sage' : 'bg-rose-light'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Current Step Content */}
        <div className="bg-white rounded-card border border-rose-light p-8 mb-8">
          <div className="flex items-center space-x-4 mb-6">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
              completedSteps.includes(currentStepData.id)
                ? 'bg-sage text-inverse'
                : 'bg-rose text-inverse'
            }`}>
              {currentStepData.icon}
            </div>
            <div>
              <h2 className="font-display text-2xl text-charcoal mb-2">
                {currentStepData.title}
              </h2>
              <p className="text-muted">{currentStepData.description}</p>
            </div>
          </div>
          
          {currentStepData.content}
        </div>

        {/* Navigation Buttons */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 0}
            className="flex items-center space-x-2"
          >
            Previous
          </Button>
          
          <Button
            onClick={handleNext}
            disabled={loading}
            className="flex items-center space-x-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-inverse border-t-transparent rounded-full animate-spin"></div>
                Processing...
              </>
            ) : (
              <>
                {currentStep === onboardingSteps.length - 1 ? 'Complete' : 'Next'}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
