-- Ensure UUID helper
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Create products table (synced from Square catalog)
CREATE TABLE IF NOT EXISTS public.products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    square_catalog_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    price_cents INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'GBP',
    image_url TEXT,
    category TEXT,
    category_id TEXT,
    variation_id TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    synced_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_products_square_id ON public.products(square_catalog_id);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_timestamp_products ON public.products;
CREATE TRIGGER set_timestamp_products
BEFORE UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. RLS: products
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Products are publicly readable" ON public.products;
    CREATE POLICY "Products are publicly readable" ON public.products FOR SELECT USING (true);
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Only service role can modify products" ON public.products;
    CREATE POLICY "Only service role can modify products" ON public.products FOR INSERT WITH CHECK ((SELECT auth.role()) = 'service_role');
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Only service role can update products" ON public.products;
    CREATE POLICY "Only service role can update products" ON public.products FOR UPDATE USING ((SELECT auth.role()) = 'service_role') WITH CHECK ((SELECT auth.role()) = 'service_role');
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Only service role can delete products" ON public.products;
    CREATE POLICY "Only service role can delete products" ON public.products FOR DELETE USING ((SELECT auth.role()) = 'service_role');
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- 3. RLS: profiles
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='profiles') THEN
    DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
    CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING ((SELECT auth.uid())::uuid = id);

    DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
    CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING ((SELECT auth.uid())::uuid = id) WITH CHECK ((SELECT auth.uid())::uuid = id);

    DROP POLICY IF EXISTS "Service role or self can insert profile" ON public.profiles;
    CREATE POLICY "Service role or self can insert profile" ON public.profiles FOR INSERT WITH CHECK (((SELECT auth.uid())::uuid = id) OR ((SELECT auth.role()) = 'service_role'));
  END IF;
END $$;

-- 4. RLS: saved_connections
ALTER TABLE IF EXISTS public.saved_connections ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='saved_connections') THEN
    DROP POLICY IF EXISTS "Users can view own saved connections" ON public.saved_connections;
    CREATE POLICY "Users can view own saved connections" ON public.saved_connections FOR SELECT USING ((SELECT auth.uid())::uuid = user_id);

    DROP POLICY IF EXISTS "Users can insert own saved connections" ON public.saved_connections;
    CREATE POLICY "Users can insert own saved connections" ON public.saved_connections FOR INSERT WITH CHECK ((SELECT auth.uid())::uuid = user_id);

    DROP POLICY IF EXISTS "Users can delete own saved connections" ON public.saved_connections;
    CREATE POLICY "Users can delete own saved connections" ON public.saved_connections FOR DELETE USING ((SELECT auth.uid())::uuid = user_id);
  END IF;
END $$;

-- 5. RLS: user_configs
ALTER TABLE IF EXISTS public.user_configs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='user_configs') THEN
    DROP POLICY IF EXISTS "Users can view own config" ON public.user_configs;
    CREATE POLICY "Users can view own config" ON public.user_configs FOR SELECT USING ((SELECT auth.uid())::uuid = user_id);

    DROP POLICY IF EXISTS "Users can insert own config" ON public.user_configs;
    CREATE POLICY "Users can insert own config" ON public.user_configs FOR INSERT WITH CHECK ((SELECT auth.uid())::uuid = user_id);

    DROP POLICY IF EXISTS "Users can update own config" ON public.user_configs;
    CREATE POLICY "Users can update own config" ON public.user_configs FOR UPDATE USING ((SELECT auth.uid())::uuid = user_id) WITH CHECK ((SELECT auth.uid())::uuid = user_id);
  END IF;
END $$;
