SET search_path TO public, extensions;

UPDATE public.vietnamese_food_composition AS vfc
SET name_primary = regexp_replace(vfc.name_primary, '\mtiệt trùng\M', 'thanh trùng', 'g')
FROM public.ingredient_sources AS source
WHERE source.id = vfc.source_id
  AND source.code = 'USDA_SR'
  AND vfc.name_en ~* '\mpasteuri[sz]ed\M'
  AND vfc.name_primary ~ '\mtiệt trùng\M';
