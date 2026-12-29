SET search_path TO public, extensions;

UPDATE public.vietnamese_food_composition AS vfc
SET name_primary = regexp_replace(
  vfc.name_primary,
  '\mchưa (sơ chế|qua chế biến)\M',
  CASE WHEN vfc.name_en ~* '\m(canned|roasted)\M' THEN 'chưa hâm nóng' ELSE 'chưa nấu' END,
  'g'
)
FROM public.ingredient_sources AS source
WHERE source.id = vfc.source_id
  AND source.code = 'USDA_SR'
  AND vfc.name_en ~* '\munprepared\M'
  AND vfc.name_primary ~ '\mchưa (sơ chế|qua chế biến)\M';

UPDATE public.vietnamese_food_composition AS vfc
SET name_primary = regexp_replace(vfc.name_primary, '\mchưa rang\M', 'chưa nấu', 'g')
FROM public.ingredient_sources AS source
WHERE source.id = vfc.source_id
  AND source.code = 'USDA_SR'
  AND vfc.name_en ~* '\mmature seeds, raw\M'
  AND vfc.name_primary ~ '\mchưa rang\M';

UPDATE public.vietnamese_food_composition AS vfc
SET name_primary = regexp_replace(vfc.name_primary, '\mdung dịch bảo quản\M', 'dung dịch', 'g')
FROM public.ingredient_sources AS source
WHERE source.id = vfc.source_id
  AND source.code = 'USDA_SR'
  AND vfc.name_en ~* '\madded solution\M'
  AND vfc.name_primary ~ '\mdung dịch bảo quản\M';

UPDATE public.vietnamese_food_composition AS vfc
SET name_primary = fix.new_name
FROM (
  VALUES
    ('usda_12071_raw', 'Các loại hạt, hạnh nhân xay nhuyễn (almond paste)', 'Các loại hạt, hạnh nhân nghiền trộn đường (almond paste)'),
    ('usda_13648_raw', 'Thịt bò vai, loại Choice, dùng để hầm hoặc bít tết, không xương, chỉ lấy phần nạc, lọc hết mỡ ngoài (0 inch), chất lượng tốt, chưa qua chế biến.', 'Thịt bò vai, dùng để hầm hoặc bít tết, không xương, chỉ lấy phần nạc, lọc hết mỡ ngoài (0 inch), loại Choice, sống'),
    ('usda_23111_raw', 'Thịt bò vai, loại Choice, dùng để hầm hoặc ăn bít tết, không xương, phần nạc và mỡ có thể tách rời, lọc hết mỡ ngoài (0 inch), chất lượng tốt, chưa qua chế biến.', 'Thịt bò vai, dùng để hầm hoặc bít tết, không xương, phần nạc và mỡ có thể tách rời, lọc hết mỡ ngoài (0 inch), loại Choice, sống')
) AS fix(id, old_name, new_name)
WHERE vfc.id = fix.id
  AND vfc.name_primary = fix.old_name;
