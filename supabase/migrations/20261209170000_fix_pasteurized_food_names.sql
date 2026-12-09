SET search_path TO public, extensions;

UPDATE public.vietnamese_food_composition AS vfc
SET name_primary = replace(vfc.name_primary, 'tiệt trùng', 'thanh trùng')
FROM public.ingredient_sources AS source
WHERE source.id = vfc.source_id
  AND source.code = 'USDA_SR'
  AND vfc.name_en ILIKE '%pasteuri%'
  AND vfc.name_primary LIKE '%tiệt trùng%';
