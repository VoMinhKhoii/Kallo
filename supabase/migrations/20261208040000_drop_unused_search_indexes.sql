SET search_path TO public, extensions;

DROP INDEX IF EXISTS public.idx_food_card_texts_embedding_256;
DROP INDEX IF EXISTS public.idx_food_composition_embedding;
DROP INDEX IF EXISTS public.idx_food_composition_trgm;
DROP INDEX IF EXISTS public.idx_food_composition_trgm_ascii;
DROP INDEX IF EXISTS public.idx_qe_name_vi_trgm;
DROP INDEX IF EXISTS public.idx_qe_name_en_trgm;
DROP INDEX IF EXISTS public.idx_qe_name_en;
