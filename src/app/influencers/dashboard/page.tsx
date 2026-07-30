"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { TrendingUp, Users, Package, DollarSign, Calendar, Download, Link2, Star } from "lucide-react";
import VideoUploadComponent from "@/components/video/VideoUploadComponent";
import Link from "next/link";

interface CommissionData {
  total_earnings: number;
  monthly_earnings: number;
  pending_payouts: number;
  total_clicks: number;
  total_conversions: number;
  conversion_rate: number;
  top_products: Array<{
    product_name: string;
    clicks: number;
    conversions: number;
    earnings: number;
  }>;
  monthly_stats: Array<{
    month: string;
    earnings: number;
    clicks: number;
    conversions: number;
  }>;
  payout_history: Array<{
    id: string;
    amount: number;
    status: 'pending' | 'processed' | 'paid';
    created_at: string;
    processed_at?: string;
    paid_at?: string;
  }>;
}

interface InfluencerProfile {
  id: string;
  handle: string;
  follower_count: number;
  storefront_slug: string;
  verified: boolean;
  commission_rate: number;
  total_earnings: number;
}

export default function InfluencerDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<InfluencerProfile | null>(null);
  const [commissionData, setCommissionData] = useState<CommissionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<'30d' | '90d' | '1y'>('30d');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/influencers/apply');
      return;
    }

    if (user) {
      fetchData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router]);

  const fetchData = async () => {
    try {
      const [profileResponse, commissionResponse] = await Promise.all([
        fetch('/api/influencers/profile'),
        fetch('/api/influencers/commissions')
      ]);

      if (profileResponse.ok) {
        const profileData = await profileResponse.json();
        setProfile(profileData.profile);
      } else if (profileResponse.status === 404) {
        // User is not an influencer
        router.push('/influencers/apply');
        return;
      }

      if (commissionResponse.ok) {
        const commissionData = await commissionResponse.json();
        setCommissionData(commissionData.commission);
      }

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`;
  
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4"></div>
          <p className="text-muted">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="font-display text-4xl text-charcoal mb-2">
                Influencer Dashboard
              </h1>
              <p className="text-muted">
                Track your earnings and performance metrics
              </p>
            </div>
            <Link href={`/${profile.storefront_slug}`}>
              <Button variant="outline" className="flex items-center space-x-2">
                <Link2 className="w-4 h-4" />
                <span>Your Storefront</span>
              </Button>
            </Link>
          </div>

          {/* Profile Info */}
          <div className="bg-white rounded-card border border-rose-light p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 bg-rose rounded-full flex items-center justify-center">
                  <span className="text-inverse text-2xl font-bold">
                    {user?.user_metadata?.full_name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U'}
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-2xl text-charcoal">
                    {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User'}
                  </h2>
                  <p className="text-muted">@{profile.handle}</p>
                  <div className="flex items-center space-x-4 mt-2">
                    <span className="text-sm text-charcoal font-medium">
                      {formatNumber(profile.follower_count)} followers
                    </span>
                    <span className="text-sm text-sage font-medium">
                      {profile.commission_rate}% commission
                    </span>
                    {profile.verified && (
                      <span className="text-sm bg-sage-light text-sage px-2 py-1 rounded-full">
                        Verified
                      </span>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="text-right">
                <p className="text-sm text-muted mb-1">Storefront URL</p>
                <p className="text-sm text-charcoal font-mono">
                  glowai.com/{profile.storefront_slug}
                </p>
              </div>
            </div>
          </div>
        </div>

        {commissionData && (
          <>
            {/* Earnings Overview */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-card border border-rose-light p-6">
                <div className="flex items-center justify-between mb-2">
                  <DollarSign className="w-8 h-8 text-rose" />
                  <span className="text-sm text-sage">+12%</span>
                </div>
                <div className="text-2xl font-bold text-charcoal">
                  {formatPrice(commissionData.total_earnings)}
                </div>
                <div className="text-sm text-muted">Total Earnings</div>
              </div>

              <div className="bg-white rounded-card border border-rose-light p-6">
                <div className="flex items-center justify-between mb-2">
                  <TrendingUp className="w-8 h-8 text-sage" />
                  <span className="text-sm text-sage">+8%</span>
                </div>
                <div className="text-2xl font-bold text-charcoal">
                  {formatPrice(commissionData.monthly_earnings)}
                </div>
                <div className="text-sm text-muted">This Month</div>
              </div>

              <div className="bg-white rounded-card border border-rose-light p-6">
                <div className="flex items-center justify-between mb-2">
                  <Package className="w-8 h-8 text-gold" />
                  <span className="text-sm text-muted">Pending</span>
                </div>
                <div className="text-2xl font-bold text-charcoal">
                  {formatPrice(commissionData.pending_payouts)}
                </div>
                <div className="text-sm text-muted">Pending Payouts</div>
              </div>

              <div className="bg-white rounded-card border border-rose-light p-6">
                <div className="flex items-center justify-between mb-2">
                  <Users className="w-8 h-8 text-rose" />
                  <span className="text-sm text-sage">
                    {commissionData.conversion_rate}%
                  </span>
                </div>
                <div className="text-2xl font-bold text-charcoal">
                  {formatNumber(commissionData.total_conversions)}
                </div>
                <div className="text-sm text-muted">Total Conversions</div>
              </div>
            </div>

            {/* Performance Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              {/* Monthly Earnings Chart */}
              <div className="bg-white rounded-card border border-rose-light p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-display text-xl text-charcoal">Monthly Earnings</h3>
                  <div className="flex space-x-2">
                    {(['30d', '90d', '1y'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setSelectedPeriod(period)}
                        className={`px-3 py-1 rounded-full text-sm ${
                          selectedPeriod === period
                            ? 'bg-rose text-inverse'
                            : 'bg-rose-light text-muted hover:text-charcoal'
                        }`}
                      >
                        {period === '30d' ? '30D' : period === '90d' ? '90D' : '1Y'}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div className="space-y-3">
                  {commissionData.monthly_stats.slice(-6).map((stat) => (
                    <div key={stat.month} className="flex items-center justify-between">
                      <span className="text-sm text-muted">{stat.month}</span>
                      <div className="flex items-center space-x-4">
                        <span className="text-sm text-charcoal font-medium">
                          {formatPrice(stat.earnings)}
                        </span>
                        <div className="w-24 bg-rose-light rounded-full h-2">
                          <div 
                            className="bg-rose h-2 rounded-full"
                            style={{ width: `${Math.min((stat.earnings / 10000) * 100, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Products */}
              <div className="bg-white rounded-card border border-rose-light p-6">
                <h3 className="font-display text-xl text-charcoal mb-6">Top Performing Products</h3>
                
                <div className="space-y-4">
                  {commissionData.top_products.slice(0, 5).map((product) => (
                    <div key={product.product_name} className="flex items-center justify-between p-3 bg-cream rounded-xl">
                      <div className="flex-1">
                        <h4 className="font-medium text-charcoal text-sm">{product.product_name}</h4>
                        <div className="flex items-center space-x-4 mt-1">
                          <span className="text-xs text-muted">
                            {formatNumber(product.clicks)} clicks
                          </span>
                          <span className="text-xs text-muted">
                            {product.conversions} conversions
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium text-charcoal">{formatPrice(product.earnings)}</div>
                        <div className="text-xs text-sage">
                          {((product.conversions / product.clicks) * 100).toFixed(1)}% rate
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Payout History */}
            <div className="bg-white rounded-card border border-rose-light p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-display text-xl text-charcoal">Payout History</h3>
                <Button variant="outline" size="sm" className="flex items-center space-x-2">
                  <Download className="w-4 h-4" />
                  <span>Export</span>
                </Button>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-rose-light">
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted">Date</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted">Amount</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted">Status</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-muted">Paid Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commissionData.payout_history.map((payout) => (
                      <tr key={payout.id} className="border-b border-rose-light">
                        <td className="py-3 px-4 text-sm text-charcoal">
                          {new Date(payout.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-sm text-charcoal font-medium">
                          {formatPrice(payout.amount)}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`text-xs px-2 py-1 rounded-full ${
                            payout.status === 'paid' ? 'bg-sage-light text-sage' :
                            payout.status === 'processed' ? 'bg-rose-light text-gold' :
                            'bg-rose-light text-rose'
                          }`}>
                            {payout.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm text-muted">
                          {payout.paid_at ? new Date(payout.paid_at).toLocaleDateString() : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Video uploads */}
        <div className="mt-8 mb-8">
          <div className="mb-4">
            <h2 className="font-display text-2xl text-charcoal">Content library</h2>
            <p className="text-sm text-muted">
              Upload tutorials for your storefront. Client thumbnails are used when available;
              FFmpeg/Whisper workers enrich jobs later via cron.
            </p>
          </div>
          <VideoUploadComponent influencerId={profile.id} />
        </div>
      </div>
    </div>
  );
}
