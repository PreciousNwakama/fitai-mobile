# AI Coach Edge Function

This function keeps OpenAI calls server-side so the mobile app never ships an AI API key.

Required Supabase secret:

```bash
supabase secrets set OPENAI_API_KEY=your-openai-api-key
```

Optional model override:

```bash
supabase secrets set OPENAI_MODEL=gpt-5.5
```

Deploy:

```bash
supabase functions deploy ai-coach
```

The React Native app calls this function through `supabase.functions.invoke("ai-coach")`.
