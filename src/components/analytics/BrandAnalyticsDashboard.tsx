"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  Eye, 
  MousePointer, 
  ShoppingCart,
  DollarSign,
  Calendar,
  Download,
  Filter,
  RefreshCw,
  Target,
  BarChart3,
  PieChart,
  Activity
} from "lucide-react";

interface Campaign {
  id: string; name: string; status: string;
  impressions: number; roi: number;
}
interface TrendPoint {
  period: string; impressions: number; roi: number;
}
interface InfluencerPerformance {
  influencer?: { name: string; handle: string };
  performance_score: number;
  follower_count: number;
  engagement_rate: number;
  conversions_generated: number;
}
interface BrandInsight {
  type: 'risk' | 'opportunity' | 'info';
  title: string; description: string;
  impact: string; action_items: string[];
}
interface BrandRecommendation {
  title: string; description: string;
  category: string; expected_impact: string; timeline: string;
}
interface RealTimeMetrics {
  active_users: number;
  current_engagement_rate: number;
  today_spend: number;
  today_conversions: number;
}
interface BrandReport {
  summary: { total_revenue: number; total_spend: number; total_impressions: number; total_conversions: number; average_roi: number };
  insights: BrandInsight[];
  recommendations: BrandRecommendation[];
}
interface DashboardData {
  campaigns: Campaign[];
  trends: TrendPoint[];
  audienceInsights: Record<string, unknown>;
  competitorAnalysis: Record<string, unknown>[];
  influencerPerformance: InfluencerPerformance[];
  roiAnalysis: Record<string, unknown>;
  realTimeMetrics: RealTimeMetrics;
  brandReport: BrandReport;
}

interface BrandAnalyticsDashboardProps {
  brandId: string;
}

export default function BrandAnalyticsDashboard({ brandId }: BrandAnalyticsDashboardProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState('30d');
  const [selectedCampaign, setSelectedCampaign] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadDashboardData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandId, dateRange, selectedCampaign]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (selectedCampaign !== 'all') params.append('campaignId', selectedCampaign);
      if (dateRange !== '30d') params.append('dateRange', JSON.stringify(getDateRange(dateRange)));

      const response = await fetch(`/api/analytics/brands/${brandId}/dashboard?${params}`);
      
      if (!response.ok) {
        throw new Error('Failed to load analytics data');
      }

      const result = await response.json();
      setData(result.data);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const getDateRange = (range: string) => {
    const end = new Date();
    const start = new Date();
    
    switch (range) {
      case '7d':
        start.setDate(start.getDate() - 7);
        break;
      case '30d':
        start.setDate(start.getDate() - 30);
        break;
      case '90d':
        start.setDate(start.getDate() - 90);
        break;
      case '1y':
        start.setFullYear(start.getFullYear() - 1);
        break;
      default:
        start.setDate(start.getDate() - 30);
    }
    
    return { start: start.toISOString(), end: end.toISOString() };
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const formatCurrency = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
  const formatNumber = (num: number) => num.toLocaleString('en-IN');
  const formatPercentage = (num: number) => `${num.toFixed(1)}%`;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-rose-light rounded-xl p-6 animate-pulse">
              <div className="w-16 h-16 bg-rose-light rounded-full mb-4"></div>
              <div className="h-4 bg-rose-light rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-rose-light rounded w-1/2"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <div className="text-red-600 mb-4">Error loading analytics data</div>
        <Button onClick={loadDashboardData} variant="outline">
          <RefreshCw className="w-4 h-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  if (!data) return null;

  const { brandReport, realTimeMetrics, campaigns, trends } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl text-charcoal mb-2">Brand Analytics Dashboard</h1>
          <p className="text-muted">Comprehensive insights into your campaign performance and ROI</p>
        </div>
        
        <div className="flex items-center space-x-3">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-4 py-2 border border-rose-light rounded-lg"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
          
          <select
            value={selectedCampaign}
            onChange={(e) => setSelectedCampaign(e.target.value)}
            className="px-4 py-2 border border-rose-light rounded-lg"
          >
            <option value="all">All Campaigns</option>
            {campaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.name}
              </option>
            ))}
          </select>
          
          <Button
            onClick={handleRefresh}
            disabled={refreshing}
            variant="outline"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          
          <Button>
            <Download className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-rose-light rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-sage-light rounded-full flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-sage" />
            </div>
            <div className="flex items-center text-green-600">
              <TrendingUp className="w-4 h-4 mr-1" />
              <span className="text-sm">+12.5%</span>
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal mb-1">
            {formatCurrency(brandReport.summary.total_spend)}
          </div>
          <div className="text-sm text-muted">Total Investment</div>
        </div>

        <div className="bg-white border border-rose-light rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-rose-light rounded-full flex items-center justify-center">
              <Eye className="w-6 h-6 text-rose" />
            </div>
            <div className="flex items-center text-green-600">
              <TrendingUp className="w-4 h-4 mr-1" />
              <span className="text-sm">+8.3%</span>
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal mb-1">
            {formatNumber(brandReport.summary.total_impressions)}
          </div>
          <div className="text-sm text-muted">Total Impressions</div>
        </div>

        <div className="bg-white border border-rose-light rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-rose-light rounded-full flex items-center justify-center">
              <ShoppingCart className="w-6 h-6 text-gold" />
            </div>
            <div className="flex items-center text-red-600">
              <TrendingDown className="w-4 h-4 mr-1" />
              <span className="text-sm">-3.2%</span>
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal mb-1">
            {formatNumber(brandReport.summary.total_conversions)}
          </div>
          <div className="text-sm text-muted">Total Conversions</div>
        </div>

        <div className="bg-white border border-rose-light rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-sage-light rounded-full flex items-center justify-center">
              <Target className="w-6 h-6 text-sage" />
            </div>
            <div className="flex items-center text-green-600">
              <TrendingUp className="w-4 h-4 mr-1" />
              <span className="text-sm">+5.7%</span>
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal mb-1">
            {formatPercentage(brandReport.summary.average_roi)}
          </div>
          <div className="text-sm text-muted">Average ROI</div>
        </div>
      </div>

      {/* Real-time Metrics */}
      <div className="bg-gradient-to-r from-rose to-sage text-inverse rounded-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl flex items-center">
            <Activity className="w-6 h-6 mr-2" />
            Real-time Metrics
          </h2>
          <div className="text-sm text-inverse/80">
            Last updated: {new Date().toLocaleTimeString()}
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div>
            <div className="text-3xl font-bold mb-1">
              {formatNumber(realTimeMetrics.active_users)}
            </div>
            <div className="text-inverse/80">Active Users</div>
          </div>
          
          <div>
            <div className="text-3xl font-bold mb-1">
              {formatPercentage(realTimeMetrics.current_engagement_rate)}
            </div>
            <div className="text-inverse/80">Engagement Rate</div>
          </div>
          
          <div>
            <div className="text-3xl font-bold mb-1">
              {formatCurrency(realTimeMetrics.today_spend)}
            </div>
            <div className="text-inverse/80">Today&apos;s Spend</div>
          </div>
          
          <div>
            <div className="text-3xl font-bold mb-1">
              {formatNumber(realTimeMetrics.today_conversions)}
            </div>
            <div className="text-inverse/80">Today&apos;s Conversions</div>
          </div>
        </div>
      </div>

      {/* Performance Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-rose-light rounded-xl p-6">
          <h2 className="font-display text-xl text-charcoal mb-4 flex items-center">
            <BarChart3 className="w-6 h-6 mr-2 text-rose" />
            Performance Trends
          </h2>
          
          <div className="space-y-4">
            {trends.slice(0, 6).map((trend) => (
              <div key={trend.period} className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-charcoal">{trend.period}</div>
                  <div className="text-sm text-muted">
                    {formatNumber(trend.impressions)} impressions
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium text-charcoal">
                    {formatPercentage(trend.roi)}
                  </div>
                  <div className="text-sm text-muted">ROI</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-rose-light rounded-xl p-6">
          <h2 className="font-display text-xl text-charcoal mb-4 flex items-center">
            <PieChart className="w-6 h-6 mr-2 text-sage" />
            Campaign Performance
          </h2>
          
          <div className="space-y-4">
            {campaigns.slice(0, 5).map((campaign) => (
              <div key={campaign.id} className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-charcoal">{campaign.name}</div>
                  <div className="text-sm text-muted">
                    {formatNumber(campaign.impressions)} impressions
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium text-charcoal">
                    {formatPercentage(campaign.roi)}
                  </div>
                  <div className="text-sm text-muted">ROI</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Influencers */}
      <div className="bg-white border border-rose-light rounded-xl p-6">
        <h2 className="font-display text-xl text-charcoal mb-4 flex items-center">
          <Users className="w-6 h-6 mr-2 text-gold" />
          Top Performing Influencers
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.influencerPerformance.slice(0, 6).map((influencer, index) => (
            <div key={influencer.influencer?.handle ?? index} className="border border-rose-light rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="font-medium text-charcoal">
                    {influencer.influencer?.name || 'Unknown'}
                  </div>
                  <div className="text-sm text-muted">
                    @{influencer.influencer?.handle || 'unknown'}
                  </div>
                </div>
                <div className="text-2xl font-bold text-rose">
                  {Math.round(influencer.performance_score)}
                </div>
              </div>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Followers:</span>
                  <span className="font-medium">{formatNumber(influencer.follower_count || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Engagement:</span>
                  <span className="font-medium">{formatPercentage(influencer.engagement_rate || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Conversions:</span>
                  <span className="font-medium">{formatNumber(influencer.conversions_generated || 0)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Insights and Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-rose-light rounded-xl p-6">
          <h2 className="font-display text-xl text-charcoal mb-4">Key Insights</h2>
          
          <div className="space-y-4">
            {brandReport.insights.map((insight) => (
              <div key={insight.title} className={`p-4 rounded-lg border ${
                insight.type === 'risk' ? 'bg-red-50 border-red-200' :
                insight.type === 'opportunity' ? 'bg-green-50 border-green-200' :
                'bg-blue-50 border-blue-200'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium text-charcoal">{insight.title}</h3>
                  <span className={`text-xs px-2 py-1 rounded-full ${
                    insight.impact === 'high' ? 'bg-red-100 text-red-800' :
                    insight.impact === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-green-100 text-green-800'
                  }`}>
                    {insight.impact} impact
                  </span>
                </div>
                <p className="text-sm text-muted mb-3">{insight.description}</p>
                <div className="space-y-1">
                  {insight.action_items.map((item: string, itemIndex: number) => (
                    <div key={itemIndex} className="text-sm text-charcoal flex items-start">
                      <span className="text-rose mr-2">•</span>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-rose-light rounded-xl p-6">
          <h2 className="font-display text-xl text-charcoal mb-4">Recommendations</h2>
          
          <div className="space-y-4">
            {brandReport.recommendations.map((rec) => (
              <div key={rec.title} className="p-4 bg-cream rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium text-charcoal">{rec.title}</h3>
                  <span className="text-xs px-2 py-1 bg-rose text-inverse rounded-full">
                    {rec.category}
                  </span>
                </div>
                <p className="text-sm text-muted mb-3">{rec.description}</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-sage font-medium">
                    Expected: {rec.expected_impact}
                  </span>
                  <span className="text-rose">
                    Timeline: {rec.timeline}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
