export type VerificationStatus =
  | "PENDING"
  | "PROCESSING"
  | "APPROVED"
  | "NEEDS_REVIEW"
  | "REJECTED"
  | "FAILED";
export type AIVerificationDecision =
  | "APPROVED"
  | "NEEDS_REVIEW"
  | "REJECTED"
  | "FAILED";
export type PdfType = "TEXT" | "SCANNED" | "MIXED" | "CORRUPTED";
export type OcrStatus =
  | "NOT_REQUIRED"
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";
export type PurchaseStatus = "CREATED" | "PAID" | "FAILED" | "REFUNDED";
export type TransactionStatus = "PENDING" | "CAPTURED" | "FAILED" | "REFUNDED";
export type ReportStatus = "OPEN" | "REVIEWED" | "RESOLVED" | "DISMISSED";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  university: string;
  course: string;
  semester: string;
  department: string;
  bio: string | null;
  total_earnings: number;
  is_banned: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminRole {
  user_id: string;
  role: "admin" | "super_admin";
  granted_by: string | null;
  created_at: string;
}

export interface Note {
  id: string;
  uploader_id: string;
  title: string;
  description: string;
  university: string;
  course: string;
  department: string;
  semester: string;
  subject: string;
  unit_number: string | null;
  language: string;
  is_free: boolean;
  price: number;
  file_path: string;
  file_name: string;
  file_size: number;
  page_count: number | null;
  verification_status: VerificationStatus;
  is_published: boolean;
  average_rating: number;
  reviews_count: number;
  downloads_count: number;
  created_at: string;
  updated_at: string;
}

export interface NoteWithDetails extends Note {
  uploader?: Pick<Profile, "id" | "full_name" | "avatar_url" | "university" | "course"> | null;
  ai_verification?: NoteAiVerification | null;
}

export interface VerificationReportJSON {
  relevance_score: number;
  title_match: boolean;
  description_match: boolean;
  subject_match: boolean;
  semester_match: boolean;
  detected_topics: string[];
  irrelevant_topics: string[];
  content_summary: string;
  quality_issues: string[];
  verification_status: AIVerificationDecision;
  reason: string;
}

export interface NoteAiVerification extends VerificationReportJSON {
  id: string;
  note_id: string;
  extracted_text_preview: string | null;
  model_used: string | null;
  pdf_type?: PdfType;
  ocr_status?: OcrStatus;
  pages_total?: number;
  pages_processed?: number;
  processing_stage?: string;
  processing_error?: string | null;
  verified_at?: string | null;
  admin_override_by: string | null;
  admin_override_reason: string | null;
  admin_overridden_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Purchase {
  id: string;
  buyer_id: string;
  note_id: string;
  seller_id: string;
  amount: number;
  status: PurchaseStatus;
  created_at: string;
  updated_at: string;
  note?: NoteWithDetails;
}

export interface Transaction {
  id: string;
  purchase_id: string;
  buyer_id: string;
  seller_id: string;
  note_id: string;
  amount: number;
  platform_fee: number;
  seller_earning: number;
  currency: string;
  gateway: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  gateway_signature: string | null;
  status: TransactionStatus;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  note?: Pick<Note, "id" | "title" | "subject">;
}

export interface Review {
  id: string;
  note_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  reviewer?: Pick<Profile, "id" | "full_name" | "avatar_url" | "university"> | null;
}

export interface DownloadRecord {
  id: string;
  note_id: string;
  user_id: string;
  downloaded_at: string;
  note?: NoteWithDetails;
}

export interface Favorite {
  id: string;
  note_id: string;
  user_id: string;
  created_at: string;
  note?: NoteWithDetails;
}

export interface Report {
  id: string;
  note_id: string;
  reporter_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
  note?: Pick<Note, "id" | "title" | "subject" | "uploader_id">;
  reporter?: Pick<Profile, "id" | "full_name" | "email">;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  link: string | null;
  is_read: boolean;
  created_at: string;
}
