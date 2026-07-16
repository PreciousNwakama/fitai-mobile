-- Community premium features: saves, quote likes, quote share analytics.

CREATE TABLE IF NOT EXISTS user_saves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  content_type TEXT CHECK (content_type IN ('post', 'quote')) NOT NULL,
  content_id TEXT NOT NULL,
  saved_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, content_type, content_id)
);

CREATE TABLE IF NOT EXISTS quote_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  quote_id INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, quote_id)
);

CREATE TABLE IF NOT EXISTS quote_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id INTEGER NOT NULL,
  platform TEXT NOT NULL,
  shared_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE user_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_shares ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_saves' AND policyname = 'Users can read their own saves') THEN
    CREATE POLICY "Users can read their own saves" ON user_saves FOR SELECT USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_saves' AND policyname = 'Users can insert their own saves') THEN
    CREATE POLICY "Users can insert their own saves" ON user_saves FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_saves' AND policyname = 'Users can delete their own saves') THEN
    CREATE POLICY "Users can delete their own saves" ON user_saves FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'quote_likes' AND policyname = 'Anyone can read quote likes') THEN
    CREATE POLICY "Anyone can read quote likes" ON quote_likes FOR SELECT USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'quote_likes' AND policyname = 'Users can insert their own quote likes') THEN
    CREATE POLICY "Users can insert their own quote likes" ON quote_likes FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'quote_likes' AND policyname = 'Users can delete their own quote likes') THEN
    CREATE POLICY "Users can delete their own quote likes" ON quote_likes FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'quote_shares' AND policyname = 'Anyone can insert quote share analytics') THEN
    CREATE POLICY "Anyone can insert quote share analytics" ON quote_shares FOR INSERT WITH CHECK (true);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_user_saves_user_content ON user_saves (user_id, content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_quote_likes_quote_id ON quote_likes (quote_id);
CREATE INDEX IF NOT EXISTS idx_quote_shares_quote_id ON quote_shares (quote_id, shared_at DESC);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE user_saves;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE quote_likes;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
