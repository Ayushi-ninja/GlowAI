import { createSupabaseServerClient } from "@/lib/supabase/server";

interface VideoUpload {
  id: string;
  influencer_id: string;
  title: string;
  description: string;
  file_path: string;
  thumbnail_path: string;
  duration: number;
  file_size: number;
  format: string;
  resolution: string;
  status: 'uploading' | 'processing' | 'ready' | 'failed' | 'published' | 'scheduled' | 'archived';
  tags: string[];
  category: 'tutorial' | 'review' | 'routine' | 'tips' | 'qna' | 'behind_scenes';
  visibility: 'public' | 'private' | 'unlisted' | 'followers_only';
  scheduled_publish_at?: string;
  created_at: string;
  updated_at: string;
}

interface VideoAnalytics {
  video_id: string;
  views: number;
  unique_views: number;
  watch_time: number;
  average_watch_duration: number;
  engagement_rate: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  click_through_rate: number;
  audience_retention: Array<{
    position: number; // percentage through video
    viewers: number;
  }>;
  demographics: {
    age_groups: Record<string, number>;
    gender_split: Record<string, number>;
    locations: Record<string, number>;
    device_types: Record<string, number>;
  };
  traffic_sources: Record<string, number>;
  performance_by_time: Record<string, number>;
}

interface VideoProcessingJob {
  id: string;
  video_id: string;
  job_type: 'thumbnail_extraction' | 'transcription' | 'content_analysis' | 'quality_enhancement';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  started_at: string;
  completed_at?: string;
  error_message?: string;
  result?: Record<string, unknown>;
}

export class VideoPlatform {
  private static instance: VideoPlatform;
  private processingQueue: Map<string, VideoProcessingJob[]> = new Map();

  static getInstance(): VideoPlatform {
    if (!VideoPlatform.instance) {
      VideoPlatform.instance = new VideoPlatform();
    }
    return VideoPlatform.instance;
  }

  async initialize(): Promise<void> {
    try {
      await this.loadProcessingQueue();
      console.info('Video platform initialized');
    } catch (error) {
      console.error('Error initializing video platform:', error);
    }
  }

  async uploadVideo(
    influencerId: string,
    file: File,
    metadata: {
      title: string;
      description: string;
      tags: string[];
      category: VideoUpload['category'];
      visibility: VideoUpload['visibility'];
      scheduled_publish_at?: string;
    }
  ): Promise<VideoUpload> {
    const supabase = createSupabaseServerClient();

    try {
      // Validate file
      this.validateVideoFile(file);

      // Create video record
      const video: Partial<VideoUpload> = {
        influencer_id: influencerId,
        title: metadata.title,
        description: metadata.description,
        file_size: file.size,
        format: file.type.split('/')[1] || 'mp4',
        status: 'uploading',
        tags: metadata.tags,
        category: metadata.category,
        visibility: metadata.visibility,
        scheduled_publish_at: metadata.scheduled_publish_at,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data: videoRecord, error: insertError } = await supabase
        .from('videos')
        .insert(video)
        .select()
        .single();

      if (insertError) throw insertError;

      // Upload file to storage
      const filePath = `videos/${influencerId}/${videoRecord.id}.${video.format}`;
      const { error: uploadError } = await supabase.storage
        .from('video-content')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Generate thumbnail
      const thumbnailPath = await this.generateThumbnail(filePath);

      // Update video record with paths
      const { data: updatedVideo, error: updateError } = await supabase
        .from('videos')
        .update({
          file_path: filePath,
          thumbnail_path: thumbnailPath,
          status: 'processing'
        })
        .eq('id', videoRecord.id)
        .select()
        .single();

      if (updateError) throw updateError;

      // Start processing jobs
      await this.startVideoProcessing(updatedVideo.id);

      return updatedVideo;
    } catch (error) {
      console.error('Error uploading video:', error);
      throw error;
    }
  }

  private validateVideoFile(file: File): void {
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm'];
    const maxSize = 500 * 1024 * 1024; // 500MB

    if (!allowedTypes.includes(file.type)) {
      throw new Error('Invalid video format. Supported formats: MP4, MOV, AVI, WebM');
    }

    if (file.size > maxSize) {
      throw new Error('Video file too large. Maximum size: 500MB');
    }
  }

  private async generateThumbnail(videoPath: string): Promise<string> {
    // Thumbnail generation requires FFmpeg worker or client-captured frame.
    // Upload route already accepts client thumbnails; this returns a pending path only.
    return videoPath.replace(/(\.[^.]+)$/, "_thumbnail.pending.jpg");
  }

  private async startVideoProcessing(videoId: string): Promise<void> {
    const jobs: VideoProcessingJob[] = [
      {
        id: this.generateJobId(),
        video_id: videoId,
        job_type: "thumbnail_extraction",
        status: "pending",
        progress: 0,
        started_at: new Date().toISOString(),
      },
      {
        id: this.generateJobId(),
        video_id: videoId,
        job_type: "transcription",
        status: "pending",
        progress: 0,
        started_at: new Date().toISOString(),
      },
      {
        id: this.generateJobId(),
        video_id: videoId,
        job_type: "content_analysis",
        status: "pending",
        progress: 0,
        started_at: new Date().toISOString(),
      },
      {
        id: this.generateJobId(),
        video_id: videoId,
        job_type: "quality_enhancement",
        status: "pending",
        progress: 0,
        started_at: new Date().toISOString(),
      },
    ];

    const supabase = createSupabaseServerClient();
    await supabase.from("video_processing_jobs").insert(jobs);
    this.processingQueue.set(videoId, jobs);

    // Mark honestly without fake progress delays — cron /api/cron/video-jobs can enrich later.
    for (const job of jobs) {
      await this.processJob(job);
    }
  }

  private async processVideoJobs(videoId: string): Promise<void> {
    const jobs = this.processingQueue.get(videoId);
    if (!jobs) return;

    for (const job of jobs) {
      try {
        await this.processJob(job);
      } catch (error) {
        console.error(`Error processing job ${job.id}:`, error);
      }
    }
  }

  private async processJob(job: VideoProcessingJob): Promise<void> {
    const supabase = createSupabaseServerClient();
    const result = await this.getJobResult(job.job_type, job.video_id);

    await supabase
      .from("video_processing_jobs")
      .update({
        status: "completed",
        progress: 100,
        completed_at: new Date().toISOString(),
        result,
      })
      .eq("id", job.id);

    await this.checkVideoProcessingCompletion(job.video_id);
  }

  private async getJobResult(jobType: string, videoId: string): Promise<Record<string, unknown>> {
    switch (jobType) {
      case "thumbnail_extraction":
        return {
          performed: false,
          note: "Use client-captured thumbnail on upload, or wire FFmpeg worker.",
          video_id: videoId,
        };

      case "transcription":
        return {
          performed: false,
          note: "Whisper/speech worker not configured — no transcript generated.",
          video_id: videoId,
        };

      case "content_analysis":
        return {
          performed: false,
          note: "Run /api/cron/video-jobs for metadata analysis, or wire a media worker.",
          video_id: videoId,
        };

      case "quality_enhancement":
        return {
          performed: false,
          note: "FFmpeg enhancement worker not configured.",
          video_id: videoId,
        };

      default:
        return { performed: false, note: `Unknown job type: ${jobType}` };
    }
  }

  private async checkVideoProcessingCompletion(videoId: string): Promise<void> {
    const supabase = createSupabaseServerClient();
    
    const { data: jobs } = await supabase
      .from('video_processing_jobs')
      .select('status')
      .eq('video_id', videoId);

    const allCompleted = jobs?.every(job => job.status === 'completed') || false;

    if (allCompleted) {
      // Update video status to ready
      await supabase
        .from('videos')
        .update({ status: 'ready' })
        .eq('id', videoId);

      // Remove from processing queue
      this.processingQueue.delete(videoId);
    }
  }

  async getInfluencerVideos(
    influencerId: string,
    status?: VideoUpload['status'],
    limit: number = 20,
    offset: number = 0
  ): Promise<VideoUpload[]> {
    const supabase = createSupabaseServerClient();

    let query = supabase
      .from('videos')
      .select('*')
      .eq('influencer_id', influencerId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  }

  async getVideoAnalytics(videoId: string): Promise<VideoAnalytics> {
    const supabase = createSupabaseServerClient();

    try {
      const { data, error } = await supabase
        .from('video_analytics')
        .select('*')
        .eq('video_id', videoId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) return data;

      return this.getEmptyAnalytics(videoId);
    } catch (error) {
      console.error('Error fetching video analytics:', error);
      return this.getEmptyAnalytics(videoId);
    }
  }

  private getEmptyAnalytics(videoId: string): VideoAnalytics {
    return {
      video_id: videoId,
      views: 0,
      unique_views: 0,
      watch_time: 0,
      average_watch_duration: 0,
      engagement_rate: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      click_through_rate: 0,
      audience_retention: [],
      demographics: {
        age_groups: {},
        gender_split: {},
        locations: {},
        device_types: {}
      },
      traffic_sources: {},
      performance_by_time: {}
    };
  }

  async updateVideo(
    videoId: string,
    influencerId: string,
    updates: Partial<VideoUpload>
  ): Promise<VideoUpload> {
    const supabase = createSupabaseServerClient();

    // Verify ownership
    const { data: video } = await supabase
      .from('videos')
      .select('*')
      .eq('id', videoId)
      .eq('influencer_id', influencerId)
      .single();

    if (!video) {
      throw new Error('Video not found or access denied');
    }

    const { data: updatedVideo, error } = await supabase
      .from('videos')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', videoId)
      .select()
      .single();

    if (error) throw error;
    return updatedVideo;
  }

  async deleteVideo(videoId: string, influencerId: string): Promise<void> {
    const supabase = createSupabaseServerClient();

    // Verify ownership
    const { data: video } = await supabase
      .from('videos')
      .select('file_path, thumbnail_path')
      .eq('id', videoId)
      .eq('influencer_id', influencerId)
      .single();

    if (!video) {
      throw new Error('Video not found or access denied');
    }

    // Delete from storage
    if (video.file_path) {
      await supabase.storage.from('video-content').remove([video.file_path]);
    }
    if (video.thumbnail_path) {
      await supabase.storage.from('video-content').remove([video.thumbnail_path]);
    }

    // Delete from database
    await supabase.from('videos').delete().eq('id', videoId);
  }

  async publishVideo(videoId: string, influencerId: string): Promise<void> {
    const supabase = createSupabaseServerClient();

    // Verify ownership and status
    const { data: video } = await supabase
      .from('videos')
      .select('status')
      .eq('id', videoId)
      .eq('influencer_id', influencerId)
      .single();

    if (!video) {
      throw new Error('Video not found or access denied');
    }

    if (video.status !== 'ready') {
      throw new Error('Video is not ready for publishing');
    }

    await supabase
      .from('videos')
      .update({ status: 'published', updated_at: new Date().toISOString() })
      .eq('id', videoId);
  }

  async scheduleVideo(
    videoId: string,
    influencerId: string,
    publishAt: string
  ): Promise<void> {
    await this.updateVideo(videoId, influencerId, {
      scheduled_publish_at: publishAt,
      status: 'scheduled'
    });
  }

  async getTrendingVideos(
    category?: VideoUpload['category'],
    limit: number = 10
  ): Promise<Array<VideoUpload & { analytics: VideoAnalytics }>> {
    const supabase = createSupabaseServerClient();

    let query = supabase
      .from('videos')
      .select(`
        *,
        analytics:video_analytics(*)
      `)
      .eq('status', 'published')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;

    if (error) throw error;

    // Sort by engagement rate
    return (data || []).sort((a, b) => 
      (b.analytics?.engagement_rate || 0) - (a.analytics?.engagement_rate || 0)
    );
  }

  async searchVideos(
    query: string,
    filters?: {
      category?: VideoUpload['category'];
      influencer_id?: string;
      tags?: string[];
      duration_range?: { min: number; max: number };
    },
    limit: number = 20
  ): Promise<Array<VideoUpload & { analytics: VideoAnalytics }>> {
    const supabase = createSupabaseServerClient();

    let dbQuery = supabase
      .from('videos')
      .select(`
        *,
        analytics:video_analytics(*),
        influencer:influencers(handle, follower_count, user:users(name))
      `)
      .eq('status', 'published')
      .eq('visibility', 'public')
      .or(`title.ilike.%${query}%,description.ilike.%${query}%`)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (filters) {
      if (filters.category) {
        dbQuery = dbQuery.eq('category', filters.category);
      }
      if (filters.influencer_id) {
        dbQuery = dbQuery.eq('influencer_id', filters.influencer_id);
      }
      if (filters.tags && filters.tags.length > 0) {
        dbQuery = dbQuery.contains('tags', filters.tags);
      }
    }

    const { data, error } = await dbQuery;

    if (error) throw error;
    return data || [];
  }

  private async loadProcessingQueue(): Promise<void> {
    // Load any pending processing jobs from database
    const supabase = createSupabaseServerClient();
    const { data: jobs } = await supabase
      .from('video_processing_jobs')
      .select('*')
      .in('status', ['pending', 'processing']);

    if (jobs) {
      jobs.forEach(job => {
        const videoJobs = this.processingQueue.get(job.video_id) || [];
        videoJobs.push(job);
        this.processingQueue.set(job.video_id, videoJobs);
      });
    }
  }

  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default VideoPlatform;
