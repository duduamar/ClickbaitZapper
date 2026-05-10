import type {
  ConnectionTestResult,
  ExtensionSettings,
  ParsedArticlePayload,
  PublicSettings,
  ProviderId,
  RevealResult
} from "./types";

export type RuntimeResult<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: string;
      code?: string;
    };

export type BackgroundRequest =
  | {
      type: "analysis:reveal";
      payload: {
        headline: string;
        url: string;
      };
    }
  | {
      type: "settings:get";
    }
  | {
      type: "settings:getPublic";
    }
  | {
      type: "settings:update";
      payload: ExtensionSettings;
    }
  | {
      type: "settings:testConnection";
      payload: {
        providerId?: ProviderId;
      };
    }
  | {
      type: "cache:clear";
    };

export type BackgroundResponse =
  | RuntimeResult<RevealResult>
  | RuntimeResult<ExtensionSettings>
  | RuntimeResult<PublicSettings>
  | RuntimeResult<ConnectionTestResult>
  | RuntimeResult<null>;

export type OffscreenRequest = {
  type: "article:parse";
  payload: ParsedArticlePayload;
};

export type ExtensionBroadcastMessage = {
  type: "settings:publicChanged";
  payload: PublicSettings;
};
