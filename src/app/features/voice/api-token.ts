/** A personal key that lets a voice assistant add items on someone's behalf. */
export interface ApiToken {
  id: string;
  label: string;
  /** The first characters, to tell tokens apart. The full token is only shown once. */
  hint: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

/** What a Siri shortcut needs to call holmal. */
export interface VoiceEndpoint {
  url: string;
  /** The public API key; sent as `apikey` header. */
  apiKey: string;
}
