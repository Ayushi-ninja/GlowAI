export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import SecurityCompliance from "@/lib/security/compliance";

export async function POST(request: NextRequest) {
  try {
    const supabase = createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action, ...data } = body;

    const security = SecurityCompliance.getInstance();
    await security.initialize();

    switch (action) {
      case 'vulnerability_scan':
        const scan = await security.performVulnerabilityScan(
          data.scan_type,
          data.target
        );
        return NextResponse.json({
          success: true,
          scan
        });

      case 'security_audit':
        const audit = await security.performSecurityAudit(
          data.audit_type,
          data.scope,
          data.auditor
        );
        return NextResponse.json({
          success: true,
          audit
        });

      case 'record_metrics':
        await security.recordSecurityMetrics(data.metrics);
        return NextResponse.json({
          success: true,
          message: "Security metrics recorded"
        });

      case 'update_policy':
        const policy = await security.updateSecurityPolicy(
          data.policy_id,
          data.updates
        );
        return NextResponse.json({
          success: true,
          policy
        });

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Error in security compliance API:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process request" },
      { status: 500 }
    );
  }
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

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const timeRange = searchParams.get('time_range') as 'hour' | 'day' | 'week' | 'month' || 'day';

    const security = SecurityCompliance.getInstance();
    await security.initialize();

    switch (action) {
      case 'dashboard':
        const dashboard = await security.getSecurityDashboard();
        return NextResponse.json({
          success: true,
          dashboard
        });

      case 'policies':
        const policies = await security.getSecurityPolicies();
        return NextResponse.json({
          success: true,
          policies
        });

      case 'metrics':
        const metrics = await security.getSecurityMetrics(timeRange);
        return NextResponse.json({
          success: true,
          metrics
        });

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }

  } catch (error) {
    console.error('Error fetching security compliance data:', error);
    return NextResponse.json(
      { error: "Failed to fetch security compliance data" },
      { status: 500 }
    );
  }
}

