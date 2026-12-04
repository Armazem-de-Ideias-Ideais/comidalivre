-- Comida Livre: initial taxonomy (docs/PRODUCT_SPEC.md 15.3). Categories and species are
-- reference data, not places: no place is ever seeded here.

insert into public.categories (slug, family, color, icon, resource_kind, moderation, default_precision, active, sort, i18n) values
-- A. Cresce livre
('arvores-frutiferas', 'A', '#D8653D', 'tree', 'plant', 'post', 'exact', true, 10, '{
  "pt-BR": {"name": "Árvore frutífera", "description": "Árvore em espaço público ou com colheita permitida.", "safety": "Confirme a espécie antes de comer. Lave bem. Não colha em beira de estrada movimentada nem em áreas tratadas com veneno."},
  "en": {"name": "Fruit tree", "description": "A tree in public space or where picking is allowed.", "safety": "Be sure of the species before eating. Wash well. Avoid busy roadsides and sprayed areas."},
  "es": {"name": "Árbol frutal", "description": "Árbol en espacio público o con cosecha permitida.", "safety": "Confirma la especie antes de comer. Lava bien. Evita bordes de rutas transitadas y zonas fumigadas."}}'),
('pancs', 'A', '#D8653D', 'leaf', 'plant', 'post', 'exact', true, 20, '{
  "pt-BR": {"name": "PANC", "description": "Planta alimentícia não convencional.", "safety": "Só coma o que você identifica com certeza. Muitas PANCs têm parecidas tóxicas, e algumas só podem ser comidas cozidas."},
  "en": {"name": "Wild edible plant", "description": "Unconventional food plant (PANC).", "safety": "Eat only what you can identify with certainty. Many have toxic look-alikes, and some must be cooked."},
  "es": {"name": "Planta comestible silvestre", "description": "Planta alimenticia no convencional.", "safety": "Come solo lo que identificas con certeza. Muchas tienen parecidas tóxicas y algunas solo se comen cocidas."}}'),
('arbustos-trepadeiras', 'A', '#D8653D', 'vine', 'plant', 'post', 'exact', true, 30, '{
  "pt-BR": {"name": "Arbusto ou trepadeira", "description": "Amoras, maracujás, pitangueiras baixas e afins.", "safety": "Confirme a espécie antes de comer. Cuidado com espinhos."},
  "en": {"name": "Shrub or vine", "description": "Berries, passion fruit and similar.", "safety": "Be sure of the species before eating. Watch for thorns."},
  "es": {"name": "Arbusto o enredadera", "description": "Moras, maracuyás y similares.", "safety": "Confirma la especie antes de comer. Cuidado con las espinas."}}'),
('castanhas-sementes', 'A', '#D8653D', 'nut', 'plant', 'post', 'exact', true, 40, '{
  "pt-BR": {"name": "Castanhas e sementes", "description": "Pinhão, nozes, castanhas.", "safety": "Algumas sementes precisam de cozimento. Descarte as mofadas."},
  "en": {"name": "Nuts and seeds", "description": "Pine nuts, walnuts, chestnuts.", "safety": "Some seeds must be cooked. Discard mouldy ones."},
  "es": {"name": "Frutos secos y semillas", "description": "Piñones, nueces, castañas.", "safety": "Algunas semillas deben cocinarse. Descarta las mohosas."}}'),
('cactos-suculentas', 'A', '#D8653D', 'cactus', 'plant', 'post', 'exact', true, 50, '{
  "pt-BR": {"name": "Cactos e suculentas", "description": "Pitaia, figo-da-índia, ora-pro-nóbis.", "safety": "Retire espinhos e gloquídios com cuidado antes de comer."},
  "en": {"name": "Cacti and succulents", "description": "Dragon fruit, prickly pear and others.", "safety": "Remove spines and glochids carefully before eating."},
  "es": {"name": "Cactus y suculentas", "description": "Pitahaya, tuna y otras.", "safety": "Retira espinas y gloquidios con cuidado antes de comer."}}'),
('fungos', 'A', '#D8653D', 'mushroom', 'plant', 'pre', 'exact', false, 60, '{
  "pt-BR": {"name": "Fungos", "description": "Desativada: cogumelos exigem identificação especializada.", "safety": "Nunca coma cogumelos silvestres sem identificação por especialista."},
  "en": {"name": "Fungi", "description": "Disabled: mushrooms require expert identification.", "safety": "Never eat wild mushrooms without expert identification."},
  "es": {"name": "Hongos", "description": "Desactivada: los hongos requieren identificación experta.", "safety": "Nunca comas hongos silvestres sin identificación experta."}}'),
-- B. Cultivo coletivo
('hortas-comunitarias', 'B', '#5F7F3E', 'sprout', 'place', 'post', 'exact', true, 110, '{
  "pt-BR": {"name": "Horta comunitária", "description": "Horta cuidada em coletivo.", "safety": "Respeite as regras de quem cuida. Pergunte antes de colher."},
  "en": {"name": "Community garden", "description": "A garden tended collectively.", "safety": "Follow the gardeners'' rules. Ask before picking."},
  "es": {"name": "Huerta comunitaria", "description": "Huerta cuidada en colectivo.", "safety": "Respeta las reglas de quien cuida. Pregunta antes de cosechar."}}'),
('pomares-publicos', 'B', '#5F7F3E', 'orchard', 'place', 'post', 'exact', true, 120, '{
  "pt-BR": {"name": "Pomar público", "description": "Conjunto de frutíferas plantadas para uso comum.", "safety": "Colha só o que vai usar e deixe para os próximos."},
  "en": {"name": "Public orchard", "description": "Fruit trees planted for common use.", "safety": "Take only what you will use and leave some for others."},
  "es": {"name": "Huerto frutal público", "description": "Frutales plantados para uso común.", "safety": "Cosecha solo lo que vas a usar y deja para los demás."}}'),
('agroflorestas', 'B', '#5F7F3E', 'forest', 'place', 'post', 'exact', true, 130, '{
  "pt-BR": {"name": "Floresta alimentar ou agrofloresta aberta", "description": "Sistema agroflorestal com acesso aberto.", "safety": "Siga as trilhas e as orientações do local."},
  "en": {"name": "Food forest", "description": "Open-access agroforestry system.", "safety": "Stay on paths and follow local guidance."},
  "es": {"name": "Bosque comestible", "description": "Sistema agroforestal de acceso abierto.", "safety": "Sigue los senderos y las indicaciones del lugar."}}'),
('jardins-comestiveis', 'B', '#5F7F3E', 'flower', 'place', 'post', 'exact', true, 140, '{
  "pt-BR": {"name": "Jardim comestível", "description": "Canteiro ou praça com plantas comestíveis.", "safety": "Confirme as espécies antes de comer."},
  "en": {"name": "Edible garden", "description": "Bed or square with edible plants.", "safety": "Be sure of the species before eating."},
  "es": {"name": "Jardín comestible", "description": "Cantero o plaza con plantas comestibles.", "safety": "Confirma las especies antes de comer."}}'),
('hortos-medicinais', 'B', '#5F7F3E', 'herb', 'place', 'post', 'exact', true, 150, '{
  "pt-BR": {"name": "Horto medicinal", "description": "Plantas medicinais cultivadas em coletivo.", "safety": "O mapa não faz recomendação terapêutica. Consulte profissionais de saúde."},
  "en": {"name": "Medicinal garden", "description": "Medicinal plants grown collectively.", "safety": "This map gives no therapeutic advice. Consult health professionals."},
  "es": {"name": "Huerto medicinal", "description": "Plantas medicinales cultivadas en colectivo.", "safety": "El mapa no hace recomendaciones terapéuticas. Consulta a profesionales de salud."}}'),
-- C. Parceiros contra o desperdício (moderação prévia)
('doacao-excedentes', 'C', '#E9B949', 'basket', 'partner', 'pre', 'exact', true, 210, '{
  "pt-BR": {"name": "Estabelecimento que doa excedentes", "description": "Comércio que doa regularmente o que sobra.", "safety": "Confira validade e conservação. Siga as regras do estabelecimento."},
  "en": {"name": "Surplus donor", "description": "A business that regularly donates surplus food.", "safety": "Check dates and storage. Follow the business''s rules."},
  "es": {"name": "Comercio que dona excedentes", "description": "Comercio que dona regularmente lo que sobra.", "safety": "Revisa vencimiento y conservación. Sigue las reglas del comercio."}}'),
('resgate-autorizado', 'C', '#E9B949', 'hand', 'partner', 'pre', 'exact', true, 220, '{
  "pt-BR": {"name": "Ponto autorizado de resgate", "description": "Local com autorização para retirada de alimentos.", "safety": "Só retire com autorização. Nunca incentive a busca em contêineres."},
  "en": {"name": "Authorised rescue point", "description": "A place where food pick-up is authorised.", "safety": "Collect only with permission. Never encourage bin diving."},
  "es": {"name": "Punto autorizado de rescate", "description": "Lugar con autorización para retirar alimentos.", "safety": "Retira solo con autorización. Nunca incentives buscar en contenedores."}}'),
('colheita-solidaria', 'C', '#E9B949', 'field', 'partner', 'pre', 'exact', true, 230, '{
  "pt-BR": {"name": "Colheita solidária", "description": "Lavoura que autoriza a colheita do que ficou.", "safety": "Combine com quem cultiva antes de entrar."},
  "en": {"name": "Gleaning", "description": "A farm that allows picking what is left.", "safety": "Arrange with the grower before entering."},
  "es": {"name": "Cosecha solidaria", "description": "Cultivo que autoriza cosechar lo que quedó.", "safety": "Acuerda con quien cultiva antes de entrar."}}'),
-- D. Solidariedade alimentar (moderação prévia)
('cozinhas-solidarias', 'D', '#7B4B7A', 'bowl', 'service', 'pre', 'exact', true, 310, '{
  "pt-BR": {"name": "Cozinha solidária ou refeição gratuita", "description": "Refeições gratuitas abertas ao público.", "safety": "Confira dias e horários antes de ir."},
  "en": {"name": "Community kitchen", "description": "Free meals open to the public.", "safety": "Check days and times before going."},
  "es": {"name": "Cocina solidaria", "description": "Comidas gratuitas abiertas al público.", "safety": "Verifica días y horarios antes de ir."}}'),
('geladeiras-comunitarias', 'D', '#7B4B7A', 'fridge', 'service', 'pre', 'exact', true, 320, '{
  "pt-BR": {"name": "Geladeira ou despensa comunitária", "description": "Ponto de troca livre de alimentos.", "safety": "Deixe só alimentos dentro da validade, embalados e identificados."},
  "en": {"name": "Community fridge or pantry", "description": "A free food sharing point.", "safety": "Leave only in-date, packed and labelled food."},
  "es": {"name": "Heladera o despensa comunitaria", "description": "Punto de intercambio libre de alimentos.", "safety": "Deja solo alimentos vigentes, envasados e identificados."}}'),
('bancos-de-alimentos', 'D', '#7B4B7A', 'boxes', 'service', 'pre', 'exact', true, 330, '{
  "pt-BR": {"name": "Banco de alimentos ou ponto de distribuição", "description": "Distribuição organizada de alimentos.", "safety": "Confira critérios e horários com a organização."},
  "en": {"name": "Food bank", "description": "Organised food distribution.", "safety": "Check criteria and hours with the organisation."},
  "es": {"name": "Banco de alimentos", "description": "Distribución organizada de alimentos.", "safety": "Consulta criterios y horarios con la organización."}}'),
-- E. Multiplicação
('bancos-de-sementes', 'E', '#346747', 'seed', 'place', 'post', 'exact', true, 410, '{
  "pt-BR": {"name": "Banco de sementes", "description": "Guarda e troca de sementes.", "safety": "Sementes tratadas não são alimento."},
  "en": {"name": "Seed bank", "description": "Seed keeping and exchange.", "safety": "Treated seeds are not food."},
  "es": {"name": "Banco de semillas", "description": "Guarda e intercambio de semillas.", "safety": "Las semillas tratadas no son alimento."}}'),
('mudas-estacas', 'E', '#346747', 'seedling', 'place', 'post', 'approx', true, 420, '{
  "pt-BR": {"name": "Doação de mudas e estacas", "description": "Quem doa mudas ou estacas para plantar.", "safety": "Prefira espécies nativas e não invasoras."},
  "en": {"name": "Seedlings and cuttings", "description": "Free seedlings or cuttings to plant.", "safety": "Prefer native, non-invasive species."},
  "es": {"name": "Plantines y estacas", "description": "Donación de plantines o estacas.", "safety": "Prefiere especies nativas y no invasoras."}}'),
-- F. Complementares: água e banheiros
('agua-potavel', 'F', '#2E6A92', 'drop', 'facility', 'post', 'exact', true, 510, '{
  "pt-BR": {"name": "Água potável", "description": "Bebedouro ou fonte de água potável.", "safety": "Confira se a água é indicada como potável no local."},
  "en": {"name": "Drinking water", "description": "Drinking fountain or potable water source.", "safety": "Check that the water is marked as drinkable on site."},
  "es": {"name": "Agua potable", "description": "Bebedero o fuente de agua potable.", "safety": "Verifica en el lugar que el agua sea potable."}}'),
('banheiros-publicos', 'F', '#2E6A92', 'toilet', 'facility', 'post', 'exact', true, 520, '{
  "pt-BR": {"name": "Banheiro público gratuito", "description": "Banheiro de uso livre e sem cobrança.", "safety": "Informe acessibilidade e horários quando souber."},
  "en": {"name": "Free public toilet", "description": "A toilet free to use.", "safety": "Note accessibility and hours when you know them."},
  "es": {"name": "Baño público gratuito", "description": "Baño de uso libre y sin cobro.", "safety": "Indica accesibilidad y horarios cuando los sepas."}}');

-- Species: only scientific and common names (well established). Typical months,
-- iNaturalist and GBIF ids are left empty until filled from the real sources.
insert into public.species (scientific_name, names, edible_parts, safety_warning) values
('Eugenia uniflora', '{"pt-BR": ["pitanga", "pitangueira"], "en": ["Surinam cherry"], "es": ["pitanga", "ñangapiry"]}', '{fruit}', null),
('Eugenia involucrata', '{"pt-BR": ["cereja-do-rio-grande"], "en": ["Rio Grande cherry"], "es": ["cereza del monte"]}', '{fruit}', null),
('Eugenia pyriformis', '{"pt-BR": ["uvaia"], "en": ["uvaia"], "es": ["uvaia"]}', '{fruit}', null),
('Plinia cauliflora', '{"pt-BR": ["jabuticaba", "jabuticabeira"], "en": ["jaboticaba"], "es": ["yabuticaba"]}', '{fruit}', null),
('Psidium guajava', '{"pt-BR": ["goiaba", "goiabeira"], "en": ["guava"], "es": ["guayaba"]}', '{fruit}', null),
('Psidium cattleyanum', '{"pt-BR": ["araçá"], "en": ["strawberry guava"], "es": ["arazá"]}', '{fruit}', null),
('Campomanesia xanthocarpa', '{"pt-BR": ["guabiroba"], "en": ["guabiroba"], "es": ["guabirá"]}', '{fruit}', null),
('Acca sellowiana', '{"pt-BR": ["goiaba-serrana", "feijoa"], "en": ["feijoa"], "es": ["guayabo del país"]}', '{fruit,flower}', null),
('Butia odorata', '{"pt-BR": ["butiá"], "en": ["jelly palm"], "es": ["butiá"]}', '{fruit}', null),
('Syagrus romanzoffiana', '{"pt-BR": ["jerivá"], "en": ["queen palm"], "es": ["pindó"]}', '{fruit}', null),
('Eriobotrya japonica', '{"pt-BR": ["nêspera", "ameixa-amarela"], "en": ["loquat"], "es": ["níspero"]}', '{fruit}',
  '{"pt-BR": "As sementes não são comestíveis.", "en": "The seeds are not edible.", "es": "Las semillas no son comestibles."}'),
('Morus nigra', '{"pt-BR": ["amora", "amoreira"], "en": ["black mulberry"], "es": ["mora"]}', '{fruit,leaf}', null),
('Allophylus edulis', '{"pt-BR": ["chal-chal", "vacum"], "en": ["chal chal"], "es": ["chal chal", "cocú"]}', '{fruit}', null),
('Hovenia dulcis', '{"pt-BR": ["uva-do-japão"], "en": ["Japanese raisin tree"], "es": ["uva japonesa"]}', '{peduncle}', null),
('Mangifera indica', '{"pt-BR": ["manga", "mangueira"], "en": ["mango"], "es": ["mango"]}', '{fruit}', null),
('Persea americana', '{"pt-BR": ["abacate", "abacateiro"], "en": ["avocado"], "es": ["palta", "aguacate"]}', '{fruit}', null),
('Citrus', '{"pt-BR": ["laranja", "bergamota", "limão"], "en": ["citrus"], "es": ["cítricos"]}', '{fruit}', null),
('Araucaria angustifolia', '{"pt-BR": ["pinhão", "araucária"], "en": ["Paraná pine"], "es": ["pino Paraná"]}', '{seed}',
  '{"pt-BR": "Coma o pinhão só cozido ou assado.", "en": "Eat the seeds only cooked or roasted.", "es": "Come los piñones solo cocidos o asados."}'),
('Passiflora edulis', '{"pt-BR": ["maracujá"], "en": ["passion fruit"], "es": ["maracuyá"]}', '{fruit}', null),
('Pereskia aculeata', '{"pt-BR": ["ora-pro-nóbis"], "en": ["Barbados gooseberry"], "es": ["ora pro nobis"]}', '{leaf,fruit}',
  '{"pt-BR": "Tem espinhos. Colha com cuidado.", "en": "It has thorns. Pick carefully.", "es": "Tiene espinas. Cosecha con cuidado."}'),
('Tropaeolum majus', '{"pt-BR": ["capuchinha"], "en": ["nasturtium"], "es": ["capuchina"]}', '{leaf,flower}', null),
('Portulaca oleracea', '{"pt-BR": ["beldroega"], "en": ["purslane"], "es": ["verdolaga"]}', '{leaf,stem}', null),
('Taraxacum officinale', '{"pt-BR": ["dente-de-leão"], "en": ["dandelion"], "es": ["diente de león"]}', '{leaf,flower,root}', null),
('Talinum paniculatum', '{"pt-BR": ["major-gomes", "beldroega-grande"], "en": ["jewels of Opar"], "es": ["carne gorda"]}', '{leaf}', null),
('Bidens pilosa', '{"pt-BR": ["picão-preto"], "en": ["black-jack"], "es": ["amor seco"]}', '{leaf}', null),
('Xanthosoma taioba', '{"pt-BR": ["taioba"], "en": ["taioba"], "es": ["taioba"]}', '{leaf,rhizome}',
  '{"pt-BR": "Nunca coma crua: só cozida. Confunde-se com plantas tóxicas parecidas, como a taioba-brava.", "en": "Never eat raw, only cooked. Easily confused with toxic look-alikes.", "es": "Nunca la comas cruda, solo cocida. Se confunde con plantas tóxicas parecidas."}'),
('Schinus terebinthifolia', '{"pt-BR": ["aroeira-vermelha", "pimenta-rosa"], "en": ["Brazilian pepper"], "es": ["aroeira", "pimienta rosa"]}', '{fruit}',
  '{"pt-BR": "Pode causar alergia. Use pouca quantidade, como tempero.", "en": "Can cause allergy. Use sparingly, as a spice.", "es": "Puede causar alergia. Usa poca cantidad, como condimento."}'),
('Rubus', '{"pt-BR": ["amora-silvestre", "framboesa"], "en": ["blackberry", "raspberry"], "es": ["zarzamora", "frambuesa"]}', '{fruit}', null);
