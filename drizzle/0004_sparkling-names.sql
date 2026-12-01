-- More published wine-led drinks than the three classics on the card.
-- Amaretto Sour, Grasshopper, Americano, Caipirinha and Long Island stay "other".
UPDATE "drinks"
SET
  "base_spirit" = 'sparkling',
  "recipe" = jsonb_set("recipe", '{baseSpirit}', '"sparkling"')
WHERE "base_spirit" = 'other'
  AND (
    lower("recipe"->'name'->>'en') IN (
      'bellini',
      'champagne cocktail',
      'hugo spritz',
      'negroni sbagliato'
    )
    OR "recipe"->'name'->>'cn' IN ('贝里尼', '香槟鸡尾酒', '雨果气泡', '错版内格罗尼')
  );