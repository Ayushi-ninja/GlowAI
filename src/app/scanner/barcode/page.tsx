"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Camera, Scan, Search, Package, CheckCircle, AlertCircle, X, ShieldCheck } from "lucide-react";

interface Product {
  id: string;
  name: string;
  brand: string;
  barcode?: string;
  category: string;
  price_inr: number;
  buy_url: string;
  platform: string;
  ingredients: string[];
  skin_types: string[];
  concerns: string[];
  description?: string;
}

interface ScanResult {
  barcode: string;
  product?: Product;
  confidence?: number;
  error?: string;
  is_available?: boolean;
  next_step?: string;
}

export default function BarcodeScannerPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/pro');
      return;
    }

    return () => {
      // Cleanup camera stream on unmount
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [user, authLoading, router, stream]);

  const startCamera = async () => {
    try {
      setError(null);
      
      // Request camera access
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' } // Use back camera if available
      });
      
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play();
      }
      
      setIsScanning(true);
    } catch (error) {
      console.error('Error accessing camera:', error);
      setError('Unable to access camera. Please check permissions and try again.');
      setShowManualInput(true);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setIsScanning(false);
  };

  const captureAndScan = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    setLoading(true);
    setError(null);

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to get canvas context");
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      let detectedBarcode: string | null = null;

      // Prefer in-browser BarcodeDetector (Chrome / Edge / Android)
      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats: string[] }) => {
            detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;

      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"],
        });
        const codes = await detector.detect(canvas);
        if (codes[0]?.rawValue) {
          detectedBarcode = codes[0].rawValue.replace(/\D/g, "");
        }
      }

      if (!detectedBarcode) {
        setShowManualInput(true);
        throw new Error(
          "No barcode detected in frame. Hold steady under good light, or enter the digits manually."
        );
      }

      const response = await fetch("/api/scanner/barcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: detectedBarcode }),
      });

      const result = await response.json();
      if (!response.ok && !result.barcode) {
        throw new Error(result.error || "Failed to scan barcode");
      }

      setScanResult({
        barcode: result.barcode || detectedBarcode,
        product: result.product,
        confidence: result.confidence,
        error: result.error,
        is_available: result.is_available,
        next_step: result.next_step,
      });
      stopCamera();
    } catch (error) {
      console.error("Error scanning barcode:", error);
      setError(error instanceof Error ? error.message : "Failed to scan barcode");
    } finally {
      setLoading(false);
    }
  };

  const searchManualBarcode = async () => {
    if (!manualBarcode.trim()) return;

    setLoading(true);
    setError(null);
    setScanResult(null);

    try {
      const response = await fetch('/api/scanner/barcode/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ barcode: manualBarcode.trim() }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Product not found');
      }

      const result = await response.json();
      setScanResult(result);

    } catch (error) {
      console.error('Error searching barcode:', error);
      setError(error instanceof Error ? error.message : 'Product not found');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`;

  if (authLoading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display text-4xl text-charcoal mb-2">
            Barcode Scanner
          </h1>
          <p className="text-muted">
            Scan or type a barcode to look up products via Open Beauty Facts. For conflict checks, use the Ingredient Scanner.
          </p>
        </div>

        <div className="mb-6 rounded-card border border-sage/30 bg-sage-light/40 p-4">
          <div className="flex gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sage" />
            <div>
              <p className="font-medium text-charcoal">Live open-data lookup</p>
              <p className="mt-1 text-sm leading-6 text-muted">
                Camera detection uses your browser&apos;s BarcodeDetector. Matches come from Open Beauty Facts / Open Food Facts — not a medical database.
              </p>
            </div>
          </div>
        </div>

        {/* Scanner Interface */}
        <div className="bg-white rounded-card border border-rose-light p-8 mb-6">
          {!isScanning ? (
            <div className="text-center">
              <div className="w-24 h-24 bg-rose rounded-full mx-auto mb-6 flex items-center justify-center">
                <Scan className="w-12 h-12 text-inverse" />
              </div>
              
              <h2 className="font-display text-2xl text-charcoal mb-4">
                Scan Product Barcode
              </h2>
              
              <p className="text-muted mb-6 max-w-md mx-auto">
                Point your camera at a barcode. Detection uses your browser&apos;s BarcodeDetector when available; you can also type a code manually.
              </p>

              <div className="space-y-4">
                <Button
                  onClick={startCamera}
                  className="flex items-center space-x-2 mx-auto"
                  size="lg"
                >
                  <Camera className="w-5 h-5" />
                  <span>Start Scanning</span>
                </Button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setShowManualInput(true)}
                    className="text-rose hover:text-rose-dark underline text-sm"
                  >
                    Enter barcode manually
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="relative">
                <video
                  ref={videoRef}
                  className="w-full rounded-card bg-black"
                  style={{ maxHeight: '400px' }}
                />
                
                {/* Scanning overlay */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-48 h-48 border-4 border-rose rounded-card">
                    <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-rose -translate-y-1/2" />
                    <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-rose -translate-x-1/2" />
                  </div>
                </div>
              </div>

              <canvas ref={canvasRef} className="hidden" />

              <div className="flex justify-center space-x-4">
                <Button
                  onClick={captureAndScan}
                  disabled={loading}
                  className="flex items-center space-x-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-inverse border-t-transparent rounded-full animate-spin"></div>
                      <span>Scanning...</span>
                    </>
                  ) : (
                    <>
                      <Scan className="w-4 h-4" />
                      <span>Capture & Scan</span>
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={stopCamera}
                  className="flex items-center space-x-2"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Manual Input */}
        {showManualInput && (
          <div className="bg-white rounded-card border border-rose-light p-6 mb-6">
              <h3 className="font-display text-xl text-charcoal mb-4">Check Barcode Availability</h3>
            
            <div className="flex space-x-4">
              <input
                type="text"
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                placeholder="Enter barcode number (e.g., 8901234567890)"
                className="flex-1 px-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose/40 text-charcoal"
              />
              
              <Button
                onClick={searchManualBarcode}
                disabled={loading || !manualBarcode.trim()}
                className="flex items-center space-x-2"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-inverse border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Search</span>
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setShowManualInput(false)}
              className="mt-4 text-rose hover:text-rose-dark text-sm"
            >
              Back to camera scanner
            </button>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="bg-rose-light border border-rose/40 rounded-card p-4 mb-6">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-rose" />
              <span className="text-rose-dark">{error}</span>
            </div>
          </div>
        )}

        {/* Scan Result */}
        {scanResult && (
          <div className="bg-white rounded-card border border-rose-light p-6">
            <div className="flex items-center space-x-2 mb-4">
              <CheckCircle className="w-5 h-5 text-sage" />
              <h3 className="font-display text-xl text-charcoal">Scan Result</h3>
            </div>

            {scanResult.product ? (
              <div className="space-y-6">
                <div>
                  <p className="text-sm text-muted mb-2">Barcode: {scanResult.barcode}</p>
                  {scanResult.confidence && (
                    <p className="text-sm text-muted">
                      Confidence: {Math.round(scanResult.confidence * 100)}%
                    </p>
                  )}
                </div>

                <div className="border-t border-rose-light pt-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-medium text-charcoal text-lg">{scanResult.product.name}</h4>
                      <p className="text-muted">{scanResult.product.brand}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-charcoal">{formatPrice(scanResult.product.price_inr)}</p>
                      <p className="text-sm text-muted">{scanResult.product.platform}</p>
                    </div>
                  </div>

                  {scanResult.product.description && (
                    <p className="text-muted mb-4">{scanResult.product.description}</p>
                  )}

                  <div className="space-y-4">
                    <div>
                      <h5 className="font-medium text-charcoal mb-2">Key Ingredients</h5>
                      <div className="flex flex-wrap gap-2">
                        {scanResult.product.ingredients.slice(0, 5).map((ingredient) => (
                          <span
                            key={ingredient}
                            className="text-xs bg-rose-light text-rose-dark px-2 py-1 rounded-full"
                          >
                            {ingredient}
                          </span>
                        ))}
                        {scanResult.product.ingredients.length > 5 && (
                          <span className="text-xs text-muted">
                            +{scanResult.product.ingredients.length - 5} more
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <h5 className="font-medium text-charcoal mb-2">Best For</h5>
                      <div className="flex flex-wrap gap-2">
                        {scanResult.product.skin_types.map((type) => (
                          <span
                            key={type}
                            className="text-xs bg-sage-light text-sage px-2 py-1 rounded-full"
                          >
                            {type}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h5 className="font-medium text-charcoal mb-2">Addresses</h5>
                      <div className="flex flex-wrap gap-2">
                        {scanResult.product.concerns.map((concern) => (
                          <span
                            key={concern}
                            className="text-xs bg-rose-light text-rose-dark px-2 py-1 rounded-full"
                          >
                            {concern}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-4 border-t border-rose-light">
                    <Link
                      href={`/scanner?barcode=${scanResult.barcode}`}
                      className="inline-flex items-center space-x-2 rounded-full border border-rose px-4 py-2 text-sm text-rose hover:bg-rose-light transition-colors"
                    >
                      <Package className="w-4 h-4" />
                      <span>Analyze Ingredients</span>
                    </Link>

                    <a
                      href={scanResult.product.buy_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-2 bg-rose text-inverse px-4 py-2 rounded-full hover:bg-rose-dark transition-colors"
                    >
                      <span>Buy on {scanResult.product.platform}</span>
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Package className="w-12 h-12 text-muted mx-auto mb-4" />
                <h4 className="font-medium text-charcoal mb-2">
                  {scanResult.is_available === false ? "Lookup Not Enabled Yet" : "Product Not Found"}
                </h4>
                <p className="text-muted mb-4">
                  Barcode: {scanResult.barcode}
                </p>
                <p className="text-sm text-muted">
                  {scanResult.error ?? "This product is not in our database yet. Try the ingredient scanner for manual analysis."}
                </p>
                {scanResult.next_step && (
                  <p className="mt-2 text-xs text-muted">{scanResult.next_step}</p>
                )}
                <Link
                  href="/scanner"
                  className="mt-4 inline-flex items-center justify-center rounded-full border border-rose px-6 py-3 text-sm text-rose hover:bg-rose-light transition-colors"
                >
                  Go to Ingredient Scanner
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
