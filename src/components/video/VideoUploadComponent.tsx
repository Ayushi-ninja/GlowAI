"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { 
  Upload, 
  X, 
  FileVideo, 
  Clock, 
  Eye, 
  Users, 
  Calendar,
  CheckCircle,
  AlertCircle
} from "lucide-react";

interface UploadedVideo {
  id: string;
  title: string;
  url: string;
  thumbnail_url?: string;
  duration?: number;
  created_at: string;
}

interface VideoUploadProps {
  onUploadComplete?: (video: UploadedVideo) => void;
  influencerId: string;
}

export default function VideoUploadComponent({ onUploadComplete, influencerId }: VideoUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [metadata, setMetadata] = useState({
    title: '',
    description: '',
    tags: [] as string[],
    category: 'tutorial' as const,
    visibility: 'public' as const,
    scheduled_publish_at: ''
  });
  const [tagInput, setTagInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [detectedDuration, setDetectedDuration] = useState(0);
  const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);
  const [jobSummary, setJobSummary] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      // Validate file
      const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm'];
      const maxSize = 500 * 1024 * 1024; // 500MB

      if (!allowedTypes.includes(selectedFile.type)) {
        setError('Invalid video format. Supported formats: MP4, MOV, AVI, WebM');
        return;
      }

      if (selectedFile.size > maxSize) {
        setError('Video file too large. Maximum size: 500MB');
        return;
      }

      setFile(selectedFile);
      setError(null);
      setThumbnailBlob(null);
      setJobSummary(null);
      readDurationAndThumbnail(selectedFile);
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !metadata.tags.includes(tagInput.trim())) {
      setMetadata(prev => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()]
      }));
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setMetadata(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a video file');
      return;
    }

    if (!metadata.title.trim()) {
      setError('Please enter a title');
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("video", file);
      if (thumbnailBlob) {
        formData.append("thumbnail", thumbnailBlob, "thumb.jpg");
      }
      formData.append(
        "metadata",
        JSON.stringify({
          ...metadata,
          duration: detectedDuration,
          scheduled_publish_at: metadata.scheduled_publish_at || undefined,
        })
      );

      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 500);

      const response = await fetch("/api/video/upload", {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Upload failed");
      }

      const result = await response.json();
      onUploadComplete?.(result.video);

      if (result.video?.id) {
        try {
          const statusRes = await fetch(`/api/video/${result.video.id}/status`);
          if (statusRes.ok) {
            const status = await statusRes.json();
            const jobs = status.jobs || [];
            const performed = jobs.filter(
              (j: { result?: { performed?: boolean } }) => j.result?.performed
            ).length;
            setJobSummary(
              `Uploaded. ${performed}/${jobs.length || 4} media jobs actually ran (thumbnail optional; transcription/FFmpeg need a worker).`
            );
          }
        } catch {
          /* status optional */
        }
      }

      setFile(null);
      setThumbnailBlob(null);
      setDetectedDuration(0);
      setMetadata({
        title: "",
        description: "",
        tags: [],
        category: "tutorial",
        visibility: "public",
        scheduled_publish_at: "",
      });
      setTagInput("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const readDurationAndThumbnail = (selected: File) => {
    const url = URL.createObjectURL(selected);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => URL.revokeObjectURL(url);

    video.onloadedmetadata = () => {
      setDetectedDuration(Math.round(video.duration || 0));
      // Seek slightly in for a usable frame
      try {
        video.currentTime = Math.min(1, (video.duration || 1) * 0.1);
      } catch {
        cleanup();
      }
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement("canvas");
        const w = video.videoWidth || 640;
        const h = video.videoHeight || 360;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          canvas.toBlob(
            (blob) => {
              if (blob) setThumbnailBlob(blob);
              cleanup();
            },
            "image/jpeg",
            0.82
          );
        } else {
          cleanup();
        }
      } catch {
        cleanup();
      }
    };

    video.onerror = () => {
      setDetectedDuration(0);
      cleanup();
    };
    video.src = url;
  };

  const formatDuration = (seconds: number) => {
    if (!seconds) return "—";
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="bg-white border border-rose-light rounded-xl p-6">
      <div className="mb-6">
        <h2 className="font-display text-2xl text-charcoal mb-2">Upload Video</h2>
        <p className="text-muted">Share your skincare expertise with the community</p>
      </div>

      {/* File Upload Area */}
      <div className="mb-6">
        <div
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
            file 
              ? 'border-rose bg-cream' 
              : 'border-rose-light hover:border-rose cursor-pointer'
          }`}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileSelect}
            className="hidden"
          />

          {file ? (
            <div className="space-y-4">
              <div className="w-16 h-16 bg-rose rounded-full flex items-center justify-center mx-auto">
                <FileVideo className="w-8 h-8 text-inverse" />
              </div>
              
              <div>
                <h3 className="font-medium text-charcoal mb-1">{file.name}</h3>
                <div className="text-sm text-muted space-y-1">
                  <div>Size: {formatFileSize(file.size)}</div>
                  <div>Type: {file.type}</div>
                  <div>Duration: {formatDuration(detectedDuration)}</div>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                }}
              >
                <X className="w-4 h-4 mr-2" />
                Remove
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-16 h-16 bg-rose-light rounded-full flex items-center justify-center mx-auto">
                <Upload className="w-8 h-8 text-rose" />
              </div>
              
              <div>
                <h3 className="font-medium text-charcoal mb-1">Click to upload video</h3>
                <p className="text-sm text-muted">
                  MP4, MOV, AVI, WebM (max 500MB)
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Metadata Form */}
      <div className="space-y-4">
        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-charcoal mb-2">
            Title *
          </label>
          <input
            type="text"
            value={metadata.title}
            onChange={(e) => setMetadata(prev => ({ ...prev, title: e.target.value }))}
            placeholder="Enter video title"
            className="w-full px-4 py-2 border border-rose-light rounded-lg focus:outline-none focus:ring-2 focus:ring-rose"
            maxLength={100}
          />
          <div className="text-xs text-muted mt-1">
            {metadata.title.length}/100 characters
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-charcoal mb-2">
            Description
          </label>
          <textarea
            value={metadata.description}
            onChange={(e) => setMetadata(prev => ({ ...prev, description: e.target.value }))}
            placeholder="Describe your video content"
            rows={4}
            className="w-full px-4 py-2 border border-rose-light rounded-lg focus:outline-none focus:ring-2 focus:ring-rose"
            maxLength={500}
          />
          <div className="text-xs text-muted mt-1">
            {metadata.description.length}/500 characters
          </div>
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-charcoal mb-2">
            Category
          </label>
          <select
            value={metadata.category}
            onChange={(e) => setMetadata(prev => ({ ...prev, category: e.target.value as typeof prev.category }))}
            className="w-full px-4 py-2 border border-rose-light rounded-lg focus:outline-none focus:ring-2 focus:ring-rose"
          >
            <option value="tutorial">Tutorial</option>
            <option value="review">Product Review</option>
            <option value="routine">Skincare Routine</option>
            <option value="tips">Tips & Tricks</option>
            <option value="qna">Q&A</option>
            <option value="behind_scenes">Behind the Scenes</option>
          </select>
        </div>

        {/* Tags */}
        <div>
          <label className="block text-sm font-medium text-charcoal mb-2">
            Tags
          </label>
          <div className="flex items-center space-x-2 mb-2">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
              placeholder="Add tags (press Enter)"
              className="flex-1 px-4 py-2 border border-rose-light rounded-lg focus:outline-none focus:ring-2 focus:ring-rose"
            />
            <Button onClick={handleAddTag} variant="outline" size="sm">
              Add
            </Button>
          </div>
          
          {metadata.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {metadata.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center px-3 py-1 bg-rose-light text-rose rounded-full text-sm"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="ml-2 text-rose hover:text-rose-dark"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Visibility */}
        <div>
          <label className="block text-sm font-medium text-charcoal mb-2">
            Visibility
          </label>
          <div className="grid grid-cols-2 gap-4">
            {[
              { value: 'public', label: 'Public', icon: Eye, description: 'Anyone can view' },
              { value: 'followers_only', label: 'Followers Only', icon: Users, description: 'Only your followers' },
              { value: 'unlisted', label: 'Unlisted', icon: Clock, description: 'Anyone with link' },
              { value: 'private', label: 'Private', icon: CheckCircle, description: 'Only you' }
            ].map((option) => (
              <label
                key={option.value}
                className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                  metadata.visibility === option.value
                    ? 'border-rose bg-cream'
                    : 'border-rose-light hover:border-rose'
                }`}
              >
                <input
                  type="radio"
                  name="visibility"
                  value={option.value}
                  checked={metadata.visibility === option.value}
                  onChange={(e) => setMetadata(prev => ({ ...prev, visibility: e.target.value as typeof prev.visibility }))}
                  className="sr-only"
                />
                <option.icon className="w-4 h-4 mr-2 text-rose" />
                <div>
                  <div className="font-medium text-charcoal">{option.label}</div>
                  <div className="text-xs text-muted">{option.description}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Schedule Publish */}
        <div>
          <label className="block text-sm font-medium text-charcoal mb-2">
            Schedule Publish (Optional)
          </label>
          <input
            type="datetime-local"
            value={metadata.scheduled_publish_at}
            onChange={(e) => setMetadata(prev => ({ ...prev, scheduled_publish_at: e.target.value }))}
            className="w-full px-4 py-2 border border-rose-light rounded-lg focus:outline-none focus:ring-2 focus:ring-rose"
            min={new Date().toISOString().slice(0, 16)}
          />
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-center p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-5 h-5 text-red-500 mr-2" />
          <span className="text-red-700">{error}</span>
        </div>
      )}

      {jobSummary && !error && (
        <div className="flex items-center p-4 bg-sage/10 border border-sage/30 rounded-lg mb-4">
          <CheckCircle className="w-5 h-5 text-sage mr-2 shrink-0" />
          <span className="text-charcoal text-sm">{jobSummary}</span>
        </div>
      )}

      {/* Upload Progress */}
      {uploading && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-charcoal">Uploading video...</span>
            <span className="text-muted">{uploadProgress}%</span>
          </div>
          <div className="w-full bg-rose-light rounded-full h-2">
            <div
              className="bg-rose h-2 rounded-full transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Submit Button */}
      <div className="flex justify-end space-x-4">
        <Button
          variant="outline"
          onClick={() => {
            setFile(null);
            setMetadata({
              title: '',
              description: '',
              tags: [],
              category: 'tutorial',
              visibility: 'public',
              scheduled_publish_at: ''
            });
            setError(null);
          }}
        >
          Cancel
        </Button>
        
        <Button
          onClick={handleUpload}
          disabled={!file || !metadata.title.trim() || uploading}
          className="bg-rose hover:bg-rose-dark"
        >
          {uploading ? 'Uploading...' : 'Upload Video'}
        </Button>
      </div>
    </div>
  );
}
