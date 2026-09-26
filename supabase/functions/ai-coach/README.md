# AI Coach Edge Function

This function keeps AI calls server-side so the mobile app never ships an AI API key.

During development, OpenAI is optional. If no key is configured, or if quota is unavailable, the function returns a free rule-based Peefit coach response.

Optional paid AI secret:

```bash
supabase secrets set OPENAI_API_KEY=your-openai-api-key
```

Optional model override:

```bash
supabase secrets set OPENAI_MODEL=gpt-6-luna
```

Deploy:

```bash
supabase functions deploy ai-coach
```

The React Native app calls this function through `supabase.functions.invoke("ai-coach")`.
