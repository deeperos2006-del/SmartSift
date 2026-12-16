export interface RoutingDecision {
  decision: "Simple" | "Complex" | "Review_Queue";
  confidence: number;
  tags: string[];
  reason: string;
}

export interface Aspect {
  aspect: string;
  sentiment: string;
  severity?: string;
}

export interface AnalysisResult {
  summary: string;
  aspects: Aspect[];
  status: string;
}
export interface BackendResponse {
  id: string;
  text: string;
  routing: RoutingDecision;
  analysis: AnalysisResult | null;
  status: string;
}

export interface PreviewRow {
  id: string;
  text: string;
  sentiment: string;
  sentiment_score: number;
  tag: string;
  action: string;
}

export interface BatchInsightsData {
  auto_resolved: number;
  critical: number;
  negative: number;
  preview_rows: number;
  row_errors: number;
  precision?: number;
}

export interface BatchItem {
  id: number | string;
  filename: string;
  status: string;
  items: number;
  processed: number;
}

export interface CurrentInsightsState {
  filename: string;
  data: PreviewRow[];
}
export interface AnnotatorItem {
  id: string;
  text: string;
  flag: "high" | "medium" | "low";
}
export interface RawQueueItem {
  id: string;
  text: string;
  reason: string;
}
