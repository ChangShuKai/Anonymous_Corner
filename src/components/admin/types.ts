export type AdminModuleKey =
  | "dashboard"
  | "submissions"
  | "ig_card"
  | "cards"
  | "comments"
  | "homepage"
  | "images"
  | "announcements"
  | "site"
  | "security"
  | "audit";

export interface ToastMessage {
  id: string;
  type: "success" | "error";
  text: string;
}

export interface SubmissionItem {
  id: string;
  tracking_code: string;
  nickname: string;
  category: string;
  content: string;
  status:
    | "pending_reply"
    | "queued"
    | "published"
    | "failed"
    | "blocked"
    | "duplicate";
  admin_reply: string | null;
  moderation_note: string | null;
  block_reason: string | null;
  image_url: string | null;
  card_number: number | null;
  published_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type NotifyFn = (type: "success" | "error", text: string) => void;

export type AdminFetchFn = <T = unknown>(
  url: string,
  options?: RequestInit
) => Promise<T>;
