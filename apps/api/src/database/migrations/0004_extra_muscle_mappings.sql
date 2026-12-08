-- Feature 003: Mapeamentos musculares adicionais para telas padrão de academia
INSERT INTO exercise_muscle_mappings (exercise_keyword, muscle_group, default_include_in_volume) VALUES
  ('OUTER THIGH', 'Adutores / Abdutores', TRUE),
  ('FLEXÃO PLANTAR', 'Panturrilhas', TRUE),
  ('CALF EXTENSION', 'Panturrilhas', TRUE),
  ('PANTURRILHA', 'Panturrilhas', TRUE),
  ('EXTENSÃO DOS COTOVELOS', 'Tríceps', TRUE),
  ('TRÍCEPS PUSH DOWN', 'Tríceps', TRUE),
  ('ROTAÇÃO DO TRONCO', 'Core / Abdômen', TRUE),
  ('OBLÍQUO', 'Core / Abdômen', TRUE),
  ('CIRCUNDUÇÃO', 'Cárdio / Mobilidade', FALSE),
  ('ADUÇÃO DAS ESCÁPULAS', 'Cárdio / Mobilidade', FALSE),
  ('RETRAÇÃO ESCAPULAR', 'Cárdio / Mobilidade', FALSE)
ON CONFLICT (exercise_keyword) DO NOTHING;
