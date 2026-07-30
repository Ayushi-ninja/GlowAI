export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import CachingStrategies from "@/lib/cache/caching-strategies";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    const cache = CachingStrategies.getInstance();
    await cache.initialize();

    switch (action) {
      case 'statistics':
        const stats = await cache.getCacheStatistics();
        return NextResponse.json({
          success: true,
          statistics: stats
        });

      case 'health':
        const health = await cache.getCacheHealthCheck();
        return NextResponse.json({
          success: true,
          health
        });

      case 'cdn_analytics':
        const cdnAnalytics = await cache.getCDNAnalytics();
        return NextResponse.json({
          success: true,
          cdn_analytics: cdnAnalytics
        });

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Error fetching cache data:', error);
    return NextResponse.json(
      { error: "Failed to fetch cache data" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, ...data } = body;

    const cache = CachingStrategies.getInstance();
    await cache.initialize();

    switch (action) {
      case 'optimize':
        const optimization = await cache.optimizeCache();
        return NextResponse.json({
          success: true,
          optimization
        });

      case 'purge_cdn':
        const purgeResult = await cache.purgeCDNCache(data.urls, data.tags);
        return NextResponse.json({
          success: true,
          purge_result: purgeResult
        });

      case 'warm_cache':
        await cache.warmCache(data.keys);
        return NextResponse.json({
          success: true,
          message: "Cache warming initiated"
        });

      case 'invalidate_by_tag':
        await cache.invalidateByTag(data.tag);
        return NextResponse.json({
          success: true,
          message: "Cache invalidated by tag"
        });

      case 'create_warmer':
        await cache.createCacheWarmer(data.name, data.keys, data.schedule);
        return NextResponse.json({
          success: true,
          message: "Cache warmer created"
        });

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Error executing cache action:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to execute cache action" },
      { status: 500 }
    );
  }
}

