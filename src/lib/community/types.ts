export type MediaType = "image" | "video";

export type ConcernFilter =
  | "all"
  | "acne"
  | "dryness"
  | "anti_aging"
  | "sensitivity"
  | "pigmentation"
  | "spf";

export interface CommunityPin {
  id: string;
  user_id: string;
  content: string;
  media_type: MediaType;
  media_url: string;
  poster_url?: string;
  /** CSS aspect-ratio hint for masonry variety, e.g. "3/4" */
  aspect?: string;
  tagged_products: string[];
  tagged_concerns: string[];
  likes_count: number;
  comments_count: number;
  saves_count: number;
  created_at: string;
  user: {
    name: string;
    avatar_url?: string;
  };
  is_liked?: boolean;
  is_saved?: boolean;
  is_demo?: boolean;
  /** Raw API field kept for create/update mapping */
  image_url?: string;
}

export interface CreatePinInput {
  content: string;
  image_url?: string;
  tagged_products?: string[];
  tagged_concerns?: string[];
}
