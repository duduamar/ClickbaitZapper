export type ProviderId =
  | "openai"
  | "anthropic"
  | "openai-compatible"
  | "mock";

export interface ProviderConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
}

export interface ProviderDefinition {
  id: ProviderId;
  label: string;
  description: string;
  requiresApiKey: boolean;
  supportsCustomBaseUrl: boolean;
  defaultConfig: ProviderConfig;
}

export interface ExtensionSettings {
  activeProviderId: ProviderId;
  detectionThreshold: number;
  debugModeEnabled: boolean;
  providers: Record<ProviderId, ProviderConfig>;
}

export interface PublicSettings {
  detectionThreshold: number;
  debugModeEnabled: boolean;
}

export interface ClickbaitAssessment {
  headline: string;
  score: number;
  threshold: number;
  isLikelyClickbait: boolean;
  reasons: string[];
  matchedPhrases: string[];
}

export interface FeedCandidate {
  postId: string;
  headline: string;
  url: string;
  normalizedUrl: string;
}

export interface ArticleContent {
  url: string;
  finalUrl: string;
  title: string;
  excerpt: string;
  textContent: string;
  byline?: string;
  siteName?: string;
  length: number;
  paywalled: boolean;
  warnings: string[];
}

export interface GenerateRevealInput {
  headline: string;
  article: ArticleContent;
}

export interface GenerateRevealOutput {
  summary: string;
  model: string;
}

export interface RevealResult {
  articleUrl: string;
  cached: boolean;
  confidence: "low" | "medium" | "high";
  generatedAt: string;
  headline: string;
  model: string;
  providerId: ProviderId;
  summary: string;
}

export interface CachedAnalysis {
  createdAt: number;
  headline: string;
  normalizedUrl: string;
  response: RevealResult;
  url: string;
}

export interface ConnectionTestResult {
  providerId: ProviderId;
  success: boolean;
  message: string;
}

export interface ParsedArticlePayload {
  html: string;
  url: string;
  finalUrl: string;
}
