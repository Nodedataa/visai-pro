/** Defect from vision inspection (Nova Pro schema). */
export interface VisionDefect {
  type: "crack" | "dent" | "leak" | "corrosion";
  severity: "low" | "medium" | "high";
  location: string;
}

/** Text-only or legacy inspection result. */
export interface InspectionResult {
  passFail: "PASS" | "FAIL" | "UNKNOWN";
  defects: string[] | VisionDefect[];
  reportText: string;
}

/** Vision-only result (defects are objects). */
export interface VisionInspectionResult {
  passFail: "PASS" | "FAIL";
  defects: VisionDefect[];
  reportText: string;
}

export interface InspectError {
  error: string;
  message?: string;
  details?: string;
  resolution?: string;
  hint?: string;
  passFail?: "UNKNOWN";
  defects?: string[] | VisionDefect[];
  reportText?: string;
}

/** Response from GET /get-upload-url. Either imageS3Key (direct) or uploadUrl + key (presigned: upload to URL then use key for /inspect). */
export interface UploadResponse {
  imageS3Key?: string;
  /** S3 key (use when uploadUrl is present). */
  key?: string;
  /** Pre-signed PUT URL: upload image binary here, then use key or imageS3Key for /inspect. */
  uploadUrl?: string;
}
