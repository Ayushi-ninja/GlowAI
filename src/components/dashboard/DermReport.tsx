"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { toast } from "sonner";

export function DermReport() {
  const [loading, setLoading] = useState(false);
  const [reportUrl, setReportUrl] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/report/derm", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setGeneratedAt(data.generatedAt);
      if (data.reportUrl) {
        setReportUrl(data.reportUrl);
        setPreview(data.reportUrl);
      } else if (data.reportBase64) {
        const url = `data:application/pdf;base64,${data.reportBase64}`;
        setReportUrl(url);
        setPreview(url);
      }
      toast.success("Derm report ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Report failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-card border border-rose-light bg-white p-6">
      <div className="mb-3 flex items-center gap-2">
        <FileText className="h-5 w-5 text-rose" />
        <h2 className="font-display text-xl text-charcoal">Derm report</h2>
      </div>
      <p className="text-sm text-muted">
        Sera compiles your routine, journal, photos, and shelf into a 6-page PDF for your dermatologist.
      </p>
      <Button className="mt-4" onClick={() => void generate()} disabled={loading}>
        {loading ? "Sera is preparing your report…" : "Generate Derm Report"}
      </Button>
      {generatedAt && (
        <p className="mt-2 text-xs text-muted">
          Generated {new Date(generatedAt).toLocaleString("en-IN")}
        </p>
      )}
      {reportUrl && (
        <div className="mt-4 space-y-2">
          <a
            href={reportUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex text-sm text-rose hover:underline"
          >
            Download / open PDF
          </a>
          {preview?.startsWith("http") && (
            <iframe
              title="Derm report preview"
              src={preview}
              className="h-64 w-full rounded-xl border border-rose-light"
            />
          )}
          <p className="text-xs text-muted">
            Share the link with your dermatologist (expires if signed URL).
          </p>
        </div>
      )}
    </div>
  );
}
