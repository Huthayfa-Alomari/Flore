-- FLORÉ Atelier reference images.
-- Unsplash images are free under the Unsplash License; Pexels image is free under Pexels License.
-- Ruscus image is CC0 1.0 Public Domain (Wikimedia Commons; author fotokoci).
UPDATE public.greenery_options
SET image = CASE name
  WHEN 'Eucalyptus' THEN 'https://images.unsplash.com/photo-1780599894712-b95e6635f330?auto=format&fit=crop&w=1200&q=80'
  WHEN 'Ruscus' THEN 'https://upload.wikimedia.org/wikipedia/commons/0/07/Ruscus_aculeatus%2C_Ladispoli%2C_Italia_%2816315456018%29.jpg'
  WHEN 'Baby''s Breath (Gypsophila)' THEN 'https://images.unsplash.com/photo-1793159438547-f58be1587b1a?auto=format&fit=crop&w=1200&q=80'
  WHEN 'Leatherleaf Fern' THEN 'https://images.unsplash.com/photo-1592405747857-06c6b9907577?auto=format&fit=crop&w=1200&q=80'
  WHEN 'Italian Ruscus' THEN 'https://upload.wikimedia.org/wikipedia/commons/0/07/Ruscus_aculeatus%2C_Ladispoli%2C_Italia_%2816315456018%29.jpg'
  WHEN 'Pittosporum' THEN 'https://images.pexels.com/photos/11257587/pexels-photo-11257587.jpeg?auto=compress&cs=tinysrgb&w=1200'
  ELSE image
END
WHERE name IN (
  'Eucalyptus',
  'Ruscus',
  'Baby''s Breath (Gypsophila)',
  'Leatherleaf Fern',
  'Italian Ruscus',
  'Pittosporum'
);

UPDATE public.vase_options
SET image = CASE name
  WHEN 'Ceramic Vase' THEN 'https://images.unsplash.com/photo-1617076678835-82040043ce2f?auto=format&fit=crop&w=1200&q=80'
  WHEN 'Classic Glass Vase' THEN 'https://images.unsplash.com/photo-1578500383798-3255e44ab1c3?auto=format&fit=crop&w=1200&q=80'
  WHEN 'No Vase' THEN 'https://images.unsplash.com/photo-1710505235775-fe00c617d95a?auto=format&fit=crop&w=1200&q=80'
  ELSE image
END
WHERE name IN ('Ceramic Vase', 'Classic Glass Vase', 'No Vase');
