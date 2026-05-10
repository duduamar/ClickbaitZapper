# Clickbait Zapper

<p align="center">
  <img src="./public/assets/logo-mark.svg" alt="Clickbait Zapper logo" width="180" />
</p>

Clickbait Zapper is a Manifest V3 Chrome extension that augments Facebook feed posts locally. When it spots an external headline that looks like clickbait, it adds a small inline card with a `Reveal hidden detail` button. Clicking the button fetches the linked article, extracts readable text with Mozilla Readability, sends only the article text plus headline to a configured LLM provider, and shows the answer directly under the post.

![Feed card mockup](./docs/mockup-feed-card.svg)

## MVP features

- Detects likely clickbait headlines in Facebook feed posts with a lightweight scoring model.
- Adds a read-only inline UI under qualifying posts.
- Fetches linked articles through the background service worker.
- Parses article HTML in an offscreen document using `DOMParser` and `@mozilla/readability`.
- Supports provider-agnostic AI configuration with built-in adapters for OpenAI, Anthropic, and generic OpenAI-compatible APIs.
- Stores settings and API keys locally in `chrome.storage.local`.
- Caches prior analysis results by normalized article URL.
- Includes unit tests for clickbait scoring, provider abstraction, and article extraction.

## Project structure

```text
.
├── public/
│   ├── assets/
│   ├── manifest.json
│   ├── options.html
│   ├── popup.html
│   ├── offscreen.html
│   └── styles/
├── scripts/
│   └── build.mjs
├── src/
│   ├── background/
│   ├── content/
│   ├── offscreen/
│   ├── options/
│   ├── popup/
│   └── shared/
├── tests/
├── docs/
│   ├── mockup-feed-card.svg
│   └── mockup-settings.svg
├── package.json
└── tsconfig.json
```

## Architecture overview

### Content script

- Scans Facebook feed posts using `MutationObserver` plus a short debounce.
- Finds external article links without relying on brittle class names.
- Scores the linked headline with the clickbait detector.
- Injects a local inline card and sends reveal requests to the background worker.

### Background service worker

- Receives content-script and settings-page messages.
- Validates and normalizes URLs.
- Fetches linked article HTML with timeout and retry handling.
- Sends the HTML to the offscreen parser.
- Routes article text to the selected LLM provider adapter.
- Caches successful reveal results locally.

### Offscreen parser

- Uses `chrome.offscreen.createDocument()` so parsing can use DOM APIs safely.
- Runs `DOMParser` and `Readability`.
- Applies basic paywall detection and fallback text extraction.

### AI layer

- `BaseLLMProvider` defines the common provider contract.
- `OpenAIProvider` uses the OpenAI Chat Completions format.
- `AnthropicProvider` uses the Anthropic Messages API.
- `GenericOpenAICompatibleProvider` supports OpenRouter, Groq, LM Studio, Ollama-compatible bridges, vLLM, and similar endpoints.
- `MockProvider` is included for local development and tests.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Build the extension

```bash
npm run build
```

This creates the unpacked extension bundle in `dist/`.

### 3. Run tests

```bash
npm test
```

## Load unpacked in Chrome

1. Open `chrome://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select the `dist` folder from this project.
5. Open Facebook and refresh the feed page after the extension loads.

## Settings and environment configuration

Open the extension popup and choose `Open settings`, or open the extension options page directly.

Configure:

- `Active provider`
- `API endpoint URL`
- `API key`
- `Model name`
- `Temperature`
- `Max tokens`
- `Clickbait threshold`

Notes:

- API keys are stored only in local extension storage.
- Content scripts do not read stored API keys.
- Only the extracted article text and the linked headline are sent to the provider.

## Example provider setups

### OpenAI

- Provider: `OpenAI`
- Endpoint: `https://api.openai.com/v1`
- Model: `gpt-4.1-mini`
- API key: your OpenAI key

### Anthropic

- Provider: `Anthropic`
- Endpoint: `https://api.anthropic.com`
- Model: `claude-3-5-haiku-latest`
- API key: your Anthropic key

### OpenRouter

- Provider: `OpenAI-compatible`
- Endpoint: `https://openrouter.ai/api/v1`
- Model: any OpenRouter chat model
- API key: your OpenRouter key

### Groq

- Provider: `OpenAI-compatible`
- Endpoint: `https://api.groq.com/openai/v1`
- Model: a Groq-compatible chat model
- API key: your Groq key

### LM Studio

- Provider: `OpenAI-compatible`
- Endpoint: `http://localhost:1234/v1`
- Model: the loaded local model name
- API key: optional

### Ollama OpenAI-compatible bridge

- Provider: `OpenAI-compatible`
- Endpoint: `http://localhost:11434/v1`
- Model: the served model name
- API key: optional

## Development workflow

```bash
npm run dev
```

This watches TypeScript entry points and rebuilds `dist/` on changes.

## Mockups

![Settings mockup](./docs/mockup-settings.svg)

## Current limitations

- Facebook DOM changes can still break feed heuristics and may need periodic tuning.
- Some JS-heavy or aggressively paywalled sites will not produce useful readable text.
- The MVP does not request optional per-domain permissions dynamically; it uses broad HTTP(S) host access because the article domains and AI endpoints are user-configurable.
- The extension does not yet support automatic reveal, source credibility scoring, or domain-specific rules.

## Future roadmap

1. Add optional source credibility indicators and domain-specific controls.
2. Support per-domain allowlists, blocklists, and custom prompt templates.
3. Add richer article fallbacks for JS-rendered pages and structured data extraction.
4. Add export/import for settings and provider presets.
5. Add optional local-only reveal mode using stronger on-device models.
6. Add end-to-end browser tests against a fixture Facebook-like feed page.
