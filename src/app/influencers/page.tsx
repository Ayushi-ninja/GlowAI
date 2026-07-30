"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { createBrowserClient } from "@/lib/supabase";
import { CheckCircle } from "lucide-react";

export default function InfluencersPage() {
  const [influencers, setInfluencers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    const fetchInfluencers = async () => {
      const { data } = await supabase
        .from("influencers")
        .select("*, profiles(full_name, avatar_url)")
        .eq("verified", true);
      if (data) setInfluencers(data);
      setLoading(false);
    };
    fetchInfluencers();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <p className="text-muted">Loading influencers...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream py-16 px-6">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="font-display text-4xl text-charcoal mb-4">Dermatologists & Influencers</h1>
          <p className="text-muted">Get inspired by verified skincare routines.</p>
        </div>
        
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {influencers.map((inf) => (
            <Link key={inf.id} href={`/${inf.storefront_slug}`} className="bg-white rounded-card border border-rose-light p-6 hover:-translate-y-1 transition-transform block">
              <div className="flex items-center space-x-4 mb-4">
                <div className="w-16 h-16 bg-rose rounded-full flex items-center justify-center overflow-hidden">
                  {inf.profiles?.avatar_url ? (
                    <Image src={inf.profiles.avatar_url} alt={inf.profiles.full_name} width={64} height={64} className="object-cover" />
                  ) : (
                    <span className="text-inverse text-xl font-bold">{inf.profiles?.full_name?.charAt(0) || "U"}</span>
                  )}
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-medium text-charcoal">{inf.profiles?.full_name}</h3>
                    <CheckCircle className="w-4 h-4 text-sage" />
                  </div>
                  <p className="text-sm text-muted">@{inf.handle}</p>
                </div>
              </div>
              <p className="text-sm text-charcoal line-clamp-3 mb-4">{inf.bio}</p>
              <div className="text-xs text-muted flex justify-between items-center border-t border-rose-light pt-4">
                <span>{inf.follower_count} followers</span>
                <span className="text-rose font-medium group-hover:text-rose-dark transition-colors">View Storefront &rarr;</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
