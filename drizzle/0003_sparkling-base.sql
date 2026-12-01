-- Wine-led classics were filed under "other" before sparkling existed.
UPDATE "drinks"
SET
  "base_spirit" = 'sparkling',
  "recipe" = jsonb_set("recipe", '{baseSpirit}', '"sparkling"')
WHERE "base_spirit" = 'other'
  AND (
    lower("recipe"->'name'->>'en') IN ('mimosa', 'kir royale', 'aperol spritz')
    OR "recipe"->'name'->>'cn' IN ('含羞草', '皇家基尔', '阿佩罗气泡')
  );