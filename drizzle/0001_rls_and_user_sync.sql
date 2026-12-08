-- ============================================================
-- 1. FUNCIÓN DE VALIDACIÓN DE LISTA BLANCA PARA RLS
-- ============================================================
-- SECURITY DEFINER permite consultar allowed_emails sin dar permisos
-- de lectura sobre esa tabla a los roles anon o authenticated.
CREATE OR REPLACE FUNCTION public.is_authorized_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.allowed_emails
    WHERE lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION public.is_authorized_user() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.is_authorized_user() TO authenticated;
--> statement-breakpoint

-- ============================================================
-- 2. TRIGGER DE SINCRONIZACIÓN AUTOMÁTICA auth.users -> public.users
-- ============================================================
-- Se dispara al registrarse un usuario en Supabase Auth (primer Magic Link).
-- Si el correo no está en allowed_emails, aborta el alta en auth.users.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_input_email TEXT;
  v_allowed_email VARCHAR(255);
  v_display_name VARCHAR(80);
  v_avatar_url TEXT;
BEGIN
  v_input_email := lower(trim(COALESCE(NEW.email, '')));

  -- Verifica pertenencia a la lista blanca y obtiene el correo canónico para la FK
  SELECT email
  INTO v_allowed_email
  FROM public.allowed_emails
  WHERE lower(email) = v_input_email
  LIMIT 1;

  IF v_allowed_email IS NULL THEN
    RAISE EXCEPTION 'Acceso denegado: el correo % no está autorizado.', v_input_email
      USING ERRCODE = '42501';
  END IF;

  -- Magic Link no incluye nombre OAuth por defecto; usa el prefijo del correo como respaldo
  v_display_name := left(
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
      split_part(v_allowed_email, '@', 1)
    ),
    80
  );

  v_avatar_url := NULLIF(trim(NEW.raw_user_meta_data ->> 'avatar_url'), '');

  INSERT INTO public.users (id, email, display_name, avatar_url)
  VALUES (NEW.id, v_allowed_email, v_display_name, v_avatar_url)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
--> statement-breakpoint

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
--> statement-breakpoint

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();
--> statement-breakpoint

-- Respaldo idempotente: sincroniza usuarios autorizados que ya existieran en auth.users
INSERT INTO public.users (id, email, display_name, avatar_url)
SELECT
  au.id,
  ae.email,
  left(
    COALESCE(
      NULLIF(trim(au.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(trim(au.raw_user_meta_data ->> 'name'), ''),
      split_part(ae.email, '@', 1)
    ),
    80
  ),
  NULLIF(trim(au.raw_user_meta_data ->> 'avatar_url'), '')
FROM auth.users au
INNER JOIN public.allowed_emails ae
  ON lower(ae.email) = lower(trim(COALESCE(au.email, '')))
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

-- ============================================================
-- 3. POLÍTICAS RLS EN TODAS LAS TABLAS Y SEGURIDAD EN LA VISTA
-- ============================================================

-- 3.1 allowed_emails: bloqueada por completo para anon y authenticated
ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE public.allowed_emails FROM anon, authenticated;
--> statement-breakpoint

-- 3.2 users: ambos usuarios leen perfiles; cada quien solo edita el suyo
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_read_users" ON public.users;
--> statement-breakpoint
CREATE POLICY "authorized_read_users"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (public.is_authorized_user());
--> statement-breakpoint

DROP POLICY IF EXISTS "owner_update_user" ON public.users;
--> statement-breakpoint
CREATE POLICY "owner_update_user"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (public.is_authorized_user() AND auth.uid() = id)
  WITH CHECK (public.is_authorized_user() AND auth.uid() = id);
--> statement-breakpoint

-- 3.3 media_items: catálogo colaborativo (lectura, edición y borrado compartidos)
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_read_media_items" ON public.media_items;
--> statement-breakpoint
CREATE POLICY "authorized_read_media_items"
  ON public.media_items
  FOR SELECT
  TO authenticated
  USING (public.is_authorized_user());
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_insert_media_items" ON public.media_items;
--> statement-breakpoint
CREATE POLICY "authorized_insert_media_items"
  ON public.media_items
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_authorized_user() AND auth.uid() = proposed_by);
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_update_media_items" ON public.media_items;
--> statement-breakpoint
CREATE POLICY "authorized_update_media_items"
  ON public.media_items
  FOR UPDATE
  TO authenticated
  USING (public.is_authorized_user())
  WITH CHECK (public.is_authorized_user());
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_delete_media_items" ON public.media_items;
--> statement-breakpoint
CREATE POLICY "authorized_delete_media_items"
  ON public.media_items
  FOR DELETE
  TO authenticated
  USING (public.is_authorized_user());
--> statement-breakpoint

-- 3.4 media_reviews: lectura compartida, pero escritura/edición/borrado solo del autor
ALTER TABLE public.media_reviews ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_read_media_reviews" ON public.media_reviews;
--> statement-breakpoint
CREATE POLICY "authorized_read_media_reviews"
  ON public.media_reviews
  FOR SELECT
  TO authenticated
  USING (public.is_authorized_user());
--> statement-breakpoint

DROP POLICY IF EXISTS "owner_insert_media_reviews" ON public.media_reviews;
--> statement-breakpoint
CREATE POLICY "owner_insert_media_reviews"
  ON public.media_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_authorized_user() AND auth.uid() = user_id);
--> statement-breakpoint

DROP POLICY IF EXISTS "owner_update_media_reviews" ON public.media_reviews;
--> statement-breakpoint
CREATE POLICY "owner_update_media_reviews"
  ON public.media_reviews
  FOR UPDATE
  TO authenticated
  USING (public.is_authorized_user() AND auth.uid() = user_id)
  WITH CHECK (public.is_authorized_user() AND auth.uid() = user_id);
--> statement-breakpoint

DROP POLICY IF EXISTS "owner_delete_media_reviews" ON public.media_reviews;
--> statement-breakpoint
CREATE POLICY "owner_delete_media_reviews"
  ON public.media_reviews
  FOR DELETE
  TO authenticated
  USING (public.is_authorized_user() AND auth.uid() = user_id);
--> statement-breakpoint

-- 3.5 countries: catálogo geográfico de solo lectura para usuarios autorizados
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_read_countries" ON public.countries;
--> statement-breakpoint
CREATE POLICY "authorized_read_countries"
  ON public.countries
  FOR SELECT
  TO authenticated
  USING (public.is_authorized_user());
--> statement-breakpoint

-- 3.6 gastronomy_logs: bitácora colaborativa del mapa
ALTER TABLE public.gastronomy_logs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_read_gastronomy_logs" ON public.gastronomy_logs;
--> statement-breakpoint
CREATE POLICY "authorized_read_gastronomy_logs"
  ON public.gastronomy_logs
  FOR SELECT
  TO authenticated
  USING (public.is_authorized_user());
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_insert_gastronomy_logs" ON public.gastronomy_logs;
--> statement-breakpoint
CREATE POLICY "authorized_insert_gastronomy_logs"
  ON public.gastronomy_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_authorized_user() AND auth.uid() = created_by);
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_update_gastronomy_logs" ON public.gastronomy_logs;
--> statement-breakpoint
CREATE POLICY "authorized_update_gastronomy_logs"
  ON public.gastronomy_logs
  FOR UPDATE
  TO authenticated
  USING (public.is_authorized_user())
  WITH CHECK (public.is_authorized_user());
--> statement-breakpoint

DROP POLICY IF EXISTS "authorized_delete_gastronomy_logs" ON public.gastronomy_logs;
--> statement-breakpoint
CREATE POLICY "authorized_delete_gastronomy_logs"
  ON public.gastronomy_logs
  FOR DELETE
  TO authenticated
  USING (public.is_authorized_user());
--> statement-breakpoint

-- 3.7 Vista v_country_progress: respeta RLS del usuario que consulta (PostgreSQL 15+)
ALTER VIEW public.v_country_progress SET (security_invoker = true);