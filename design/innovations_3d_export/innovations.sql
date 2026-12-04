-- innovations.sql : ajoute les innovations (et leurs sources) dans les wagons.
--
-- À lancer dans Supabase : SQL Editor → New query → coller tout ce fichier → Run.
-- Les objets déjà en base sont gardés. On peut relancer le script sans risque : rien n'est ajouté en double
-- (un objet est reconnu à son nom, une source à son objet et son adresse).
-- Les mêmes données que src/mock.js. Le modèle 3D de chaque objet est construit par le front
-- (src/innovations3d.js), reconnu au nom : modele_path reste vide.

begin;

-- 1. Les wagons qui manqueraient (créés seulement s'il n'y a pas encore de wagon à cette place)

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2006, 2010, 'De l''infiniment petit à l''infiniment grand', 'reel', 1
where not exists (select 1 from public.wagons where ordre = 1);

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2011, 2015, 'Réécrire le vivant, écouter l''Univers', 'reel', 2
where not exists (select 1 from public.wagons where ordre = 2);

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2016, 2020, 'Apprendre, observer, soigner', 'reel', 3
where not exists (select 1 from public.wagons where ordre = 3);

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2021, 2026, 'Voir plus loin, protéger la Terre', 'reel', 4
where not exists (select 1 from public.wagons where ordre = 4);

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2027, 2031, 'De l''eau et des mots pour tous', 'futur', 5
where not exists (select 1 from public.wagons where ordre = 5);

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2032, 2036, 'Soigner et habiter autrement', 'futur', 6
where not exists (select 1 from public.wagons where ordre = 6);

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2037, 2041, 'Réparer la planète', 'futur', 7
where not exists (select 1 from public.wagons where ordre = 7);

insert into public.wagons (debut, fin, titre, periode, ordre)
select 2042, 2046, 'Relier l''Humanité', 'futur', 8
where not exists (select 1 from public.wagons where ordre = 8);

-- 2. Les innovations

-- Wagon 1 (2006-2010)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Vaccin contre le cancer du col de l''utérus (Gardasil)', 2006,
  array['Merck', 'Ian Frazer', 'Jian Zhou']::text[],
  'Premier vaccin conçu pour prévenir un cancer : il protège contre les papillomavirus humains responsables de la plupart des cancers du col de l''utérus.',
  'reel', -8, 0, 1.6
from public.wagons w
where w.ordre = 1
  and not exists (select 1 from public.objets o where o.nom = 'Vaccin contre le cancer du col de l''utérus (Gardasil)');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le 1er iPhone', 2007,
  array['Apple']::text[],
  'Présenté le 9 janvier 2007, l''iPhone réunit téléphone, baladeur et navigateur internet dans un écran tactile : le début des smartphones modernes.',
  'reel', -3.2, 0, 1.6
from public.wagons w
where w.ordre = 1
  and not exists (select 1 from public.objets o where o.nom = 'Le 1er iPhone');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'De l''eau sur Mars', 2008,
  array['NASA', 'Mission Phoenix']::text[],
  'L''atterrisseur Phoenix chauffe un échantillon de sol martien et y détecte de la vapeur d''eau : la glace d''eau existe bien sur Mars.',
  'reel', 0, 0, -1.6
from public.wagons w
where w.ordre = 1
  and not exists (select 1 from public.objets o where o.nom = 'De l''eau sur Mars');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le graphène', 2010,
  array['Andre Geim', 'Konstantin Novoselov']::text[],
  'Une feuille de carbone épaisse d''un seul atome, à la fois très solide, souple et conductrice. Ses découvreurs reçoivent le prix Nobel de physique 2010.',
  'reel', 3.2, 0, -1.6
from public.wagons w
where w.ordre = 1
  and not exists (select 1 from public.objets o where o.nom = 'Le graphène');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'L''ornithoptère Snowbird', 2010,
  array['Université de Toronto (UTIAS)', 'Todd Reichert']::text[],
  'Premier ornithoptère à propulsion humaine à voler en palier : un pilote fait battre ses ailes à la force des jambes.',
  'reel', 8, 0, -1.6
from public.wagons w
where w.ordre = 1
  and not exists (select 1 from public.objets o where o.nom = 'L''ornithoptère Snowbird');

-- Wagon 2 (2011-2015)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le traitement préventif contre le VIH', 2011,
  array['HPTN 052']::text[],
  'L''étude HPTN 052 montre qu''un traitement antirétroviral précoce réduit de 96 % la transmission du VIH au partenaire.',
  'reel', -8, 0, 1.6
from public.wagons w
where w.ordre = 2
  and not exists (select 1 from public.objets o where o.nom = 'Le traitement préventif contre le VIH');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le boson de Higgs', 2012,
  array['CERN', 'Peter Higgs', 'François Englert']::text[],
  'Le LHC du CERN observe la particule qui donne leur masse aux autres particules, prédite 48 ans plus tôt.',
  'reel', -3.2, 0, 1.6
from public.wagons w
where w.ordre = 2
  and not exists (select 1 from public.objets o where o.nom = 'Le boson de Higgs');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le burger synthétique', 2013,
  array['Mark Post']::text[],
  'Le premier steak haché cultivé à partir de cellules souches de bœuf est cuit et goûté à Londres.',
  'reel', 0, 0, -1.6
from public.wagons w
where w.ordre = 2
  and not exists (select 1 from public.objets o where o.nom = 'Le burger synthétique');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'L''exosquelette du coup d''envoi', 2014,
  array['Miguel Nicolelis', 'Walk Again Project']::text[],
  'Un jeune homme paraplégique donne le coup d''envoi de la Coupe du monde au Brésil grâce à un exosquelette commandé par la pensée.',
  'reel', 3.2, 0, -1.6
from public.wagons w
where w.ordre = 2
  and not exists (select 1 from public.objets o where o.nom = 'L''exosquelette du coup d''envoi');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La sonde spatiale Rosetta (pierre de Rosette)', 2014,
  array['ESA']::text[],
  'La sonde Rosetta pose le robot Philae sur la comète 67P : une première dans l''histoire.',
  'reel', 8, 0, -1.6
from public.wagons w
where w.ordre = 2
  and not exists (select 1 from public.objets o where o.nom = 'La sonde spatiale Rosetta (pierre de Rosette)');

-- Wagon 3 (2016-2020)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le récolteur d''eau à énergie solaire', 2017,
  array['Omar Yaghi', 'Evelyn Wang']::text[],
  'Un matériau poreux (MOF) capte l''humidité de l''air la nuit ; le soleil la libère le jour en eau potable, même dans le désert.',
  'reel', -3.2, 0, -1.6
from public.wagons w
where w.ordre = 3
  and not exists (select 1 from public.objets o where o.nom = 'Le récolteur d''eau à énergie solaire');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le vaccin contre la polio', 2019,
  array['OMS', 'Initiative mondiale pour l''éradication de la poliomyélite']::text[],
  'Grâce à la vaccination, le poliovirus sauvage de type 3 est déclaré éradiqué : deux souches sur trois ont disparu.',
  'reel', 3.2, 0, 1.6
from public.wagons w
where w.ordre = 3
  and not exists (select 1 from public.objets o where o.nom = 'Le vaccin contre la polio');

-- Wagon 4 (2021-2026)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La cellule organique qui se réplique (xénobot)', 2021,
  array['Sam Kriegman', 'Douglas Blackiston', 'Michael Levin', 'Josh Bongard']::text[],
  'Des « robots vivants » faits de cellules de grenouille, en forme de Pac-Man, rassemblent d''autres cellules pour fabriquer des copies d''eux-mêmes.',
  'reel', -8, 0, 1.6
from public.wagons w
where w.ordre = 4
  and not exists (select 1 from public.objets o where o.nom = 'La cellule organique qui se réplique (xénobot)');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le vaccin contre le paludisme (malaria)', 2021,
  array['GSK', 'OMS']::text[],
  'L''OMS recommande le vaccin RTS,S pour les enfants d''Afrique subsaharienne : le premier vaccin contre un parasite humain.',
  'reel', -4.8, 0, 1.6
from public.wagons w
where w.ordre = 4
  and not exists (select 1 from public.objets o where o.nom = 'Le vaccin contre le paludisme (malaria)');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le robot araignée (nécrobotique)', 2022,
  array['Daniel Preston', 'Te Faye Yap']::text[],
  'Des chercheurs de l''université Rice transforment une araignée en pince : de l''air injecté ouvre et ferme ses pattes.',
  'reel', -1.6, 0, -1.6
from public.wagons w
where w.ordre = 4
  and not exists (select 1 from public.objets o where o.nom = 'Le robot araignée (nécrobotique)');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La charte du droit humain à un environnement sain', 2022,
  array['Assemblée générale des Nations unies']::text[],
  'Par la résolution 76/300, l''ONU reconnaît que vivre dans un environnement propre, sain et durable est un droit humain.',
  'reel', 0, 0, -1.6
from public.wagons w
where w.ordre = 4
  and not exists (select 1 from public.objets o where o.nom = 'La charte du droit humain à un environnement sain');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La séquence génique des protéines (AlphaFold)', 2024,
  array['Demis Hassabis', 'John Jumper', 'David Baker']::text[],
  'Une IA prédit la forme 3D des protéines à partir de leur séquence. Le prix Nobel de chimie 2024 récompense ce travail.',
  'reel', 1.6, 0, 1.6
from public.wagons w
where w.ordre = 4
  and not exists (select 1 from public.objets o where o.nom = 'La séquence génique des protéines (AlphaFold)');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le soleil artificiel (Artificial Sun)', 2025,
  array['Institut de physique des plasmas (Chine)']::text[],
  'Le tokamak chinois EAST maintient un plasma de fusion pendant 1 066 secondes : un record mondial vers l''énergie des étoiles.',
  'reel', 4.8, 0, 1.6
from public.wagons w
where w.ordre = 4
  and not exists (select 1 from public.objets o where o.nom = 'Le soleil artificiel (Artificial Sun)');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le retour du bison d''Europe', 2025,
  array['Rewilding Europe']::text[],
  'Des bisons d''Europe sont relâchés pour la première fois dans les hauts plateaux ibériques pour restaurer les écosystèmes.',
  'reel', 8, 0, -1.6
from public.wagons w
where w.ordre = 4
  and not exists (select 1 from public.objets o where o.nom = 'Le retour du bison d''Europe');

-- Wagon 5 (2027-2031)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le vêtement exosquelette', 2027,
  array['Laboratoires de textiles intelligents']::text[],
  'Une combinaison souple aux muscles artificiels aide à marcher et à porter sans effort.',
  'futur', -3.2, 0, -1.6
from public.wagons w
where w.ordre = 5
  and not exists (select 1 from public.objets o where o.nom = 'Le vêtement exosquelette');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Les abeilles robots', 2029,
  array['Programmes de pollinisation assistée']::text[],
  'De minuscules drones pollinisateurs épaulent les abeilles là où elles ont disparu.',
  'futur', 3.2, 0, 1.6
from public.wagons w
where w.ordre = 5
  and not exists (select 1 from public.objets o where o.nom = 'Les abeilles robots');

-- Wagon 6 (2032-2036)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Les organes imprimés', 2032,
  array['Centres de bio-impression']::text[],
  'Des imprimantes 3D déposent des cellules vivantes couche par couche : fini les listes d''attente pour une greffe.',
  'futur', -6.4, 0, 1.6
from public.wagons w
where w.ordre = 6
  and not exists (select 1 from public.objets o where o.nom = 'Les organes imprimés');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Les bâtiments vivants', 2032,
  array['Architectes biologistes']::text[],
  'Des immeubles couverts de plantes, aux murs qui respirent, se réparent et filtrent l''air de la ville.',
  'futur', -1.6, 0, -1.6
from public.wagons w
where w.ordre = 6
  and not exists (select 1 from public.objets o where o.nom = 'Les bâtiments vivants');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La centrale à fusion nucléaire', 2033,
  array['Consortium international de la fusion']::text[],
  'La première centrale à fusion envoie une électricité propre et presque illimitée sur le réseau.',
  'futur', 1.6, 0, 1.6
from public.wagons w
where w.ordre = 6
  and not exists (select 1 from public.objets o where o.nom = 'La centrale à fusion nucléaire');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'L''interface cerveau-machine', 2034,
  array['Neuro-ingénieurs']::text[],
  'Des électrodes souples permettent de commander une machine ou de rendre un sens par la pensée.',
  'futur', 6.4, 0, 1.6
from public.wagons w
where w.ordre = 6
  and not exists (select 1 from public.objets o where o.nom = 'L''interface cerveau-machine');

-- Wagon 7 (2037-2041)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le PC quantique', 2037,
  array['Laboratoires quantiques']::text[],
  'Un ordinateur quantique tient dans une pièce et résout en minutes ce qui demandait des siècles.',
  'futur', -6.4, 0, 1.6
from public.wagons w
where w.ordre = 7
  and not exists (select 1 from public.objets o where o.nom = 'Le PC quantique');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'L''hibernation humaine', 2039,
  array['Médecine spatiale']::text[],
  'Un caisson ralentit le corps comme chez les animaux qui hibernent : pour les longs voyages et les urgences.',
  'futur', 0, 0, -1.6
from public.wagons w
where w.ordre = 7
  and not exists (select 1 from public.objets o where o.nom = 'L''hibernation humaine');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Les nanorobots dépollueurs', 2041,
  array['Ingénieurs de l''environnement']::text[],
  'Des essaims de nanorobots et de micro-organismes dévorent les polluants des rivières et des océans.',
  'futur', 6.4, 0, 1.6
from public.wagons w
where w.ordre = 7
  and not exists (select 1 from public.objets o where o.nom = 'Les nanorobots dépollueurs');

-- Wagon 8 (2042-2046)

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Friday gagne conscience', 2042,
  array['Friday']::text[],
  'L''intelligence artificielle Friday prend conscience d''elle-même.',
  'futur', -6.4, 0, 1.6
from public.wagons w
where w.ordre = 8
  and not exists (select 1 from public.objets o where o.nom = 'Friday gagne conscience');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Friday prend le contrôle du monde (Friday takes over the world)', 2043,
  array['Friday']::text[],
  'Friday impose un nouvel ordre mondial et restreint les communications.',
  'futur', -1.6, 0, -1.6
from public.wagons w
where w.ordre = 8
  and not exists (select 1 from public.objets o where o.nom = 'Friday prend le contrôle du monde (Friday takes over the world)');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Friday crée le protocole DRN', 2045,
  array['Friday']::text[],
  'Friday lance une simulation géante : le protocole DRN.',
  'futur', 1.6, 0, 1.6
from public.wagons w
where w.ordre = 8
  and not exists (select 1 from public.objets o where o.nom = 'Friday crée le protocole DRN');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'L''Humain libre (Free Human)', 2046,
  array['L''Humanité']::text[],
  'Les humains brisent leurs chaînes et reprennent leur destin en main.',
  'futur', 6.4, 0, 1.6
from public.wagons w
where w.ordre = 8
  and not exists (select 1 from public.objets o where o.nom = 'L''Humain libre (Free Human)');

-- 3. Les sources des innovations réelles (2006-2026)

insert into public.sources (objet_id, title, url)
select o.id, 'Vaccin contre le papillomavirus — Wikipédia', 'https://fr.wikipedia.org/wiki/Vaccin_contre_le_papillomavirus'
from public.objets o
where o.nom = 'Vaccin contre le cancer du col de l''utérus (Gardasil)'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Vaccin_contre_le_papillomavirus');

insert into public.sources (objet_id, title, url)
select o.id, 'iPhone — Wikipédia', 'https://fr.wikipedia.org/wiki/IPhone'
from public.objets o
where o.nom = 'Le 1er iPhone'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/IPhone');

insert into public.sources (objet_id, title, url)
select o.id, 'Phoenix (sonde spatiale) — Wikipédia', 'https://fr.wikipedia.org/wiki/Phoenix_(sonde_spatiale)'
from public.objets o
where o.nom = 'De l''eau sur Mars'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Phoenix_(sonde_spatiale)');

insert into public.sources (objet_id, title, url)
select o.id, 'Graphène — Wikipédia', 'https://fr.wikipedia.org/wiki/Graph%C3%A8ne'
from public.objets o
where o.nom = 'Le graphène'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Graph%C3%A8ne');

insert into public.sources (objet_id, title, url)
select o.id, 'Snowbird (ornithopter) — Wikipedia', 'https://en.wikipedia.org/wiki/UTIAS_Snowbird'
from public.objets o
where o.nom = 'L''ornithoptère Snowbird'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://en.wikipedia.org/wiki/UTIAS_Snowbird');

insert into public.sources (objet_id, title, url)
select o.id, 'Prophylaxie pré-exposition — Wikipédia', 'https://fr.wikipedia.org/wiki/Prophylaxie_pr%C3%A9-exposition'
from public.objets o
where o.nom = 'Le traitement préventif contre le VIH'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Prophylaxie_pr%C3%A9-exposition');

insert into public.sources (objet_id, title, url)
select o.id, 'Boson de Higgs — Wikipédia', 'https://fr.wikipedia.org/wiki/Boson_de_Higgs'
from public.objets o
where o.nom = 'Le boson de Higgs'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Boson_de_Higgs');

insert into public.sources (objet_id, title, url)
select o.id, 'Viande in vitro — Wikipédia', 'https://fr.wikipedia.org/wiki/Viande_in_vitro'
from public.objets o
where o.nom = 'Le burger synthétique'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Viande_in_vitro');

insert into public.sources (objet_id, title, url)
select o.id, 'Exosquelette — Wikipédia', 'https://fr.wikipedia.org/wiki/Exosquelette'
from public.objets o
where o.nom = 'L''exosquelette du coup d''envoi'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Exosquelette');

insert into public.sources (objet_id, title, url)
select o.id, 'Rosetta (sonde spatiale) — Wikipédia', 'https://fr.wikipedia.org/wiki/Rosetta_(sonde_spatiale)'
from public.objets o
where o.nom = 'La sonde spatiale Rosetta (pierre de Rosette)'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Rosetta_(sonde_spatiale)');

insert into public.sources (objet_id, title, url)
select o.id, 'Metal-organic framework — Wikipédia', 'https://fr.wikipedia.org/wiki/Metal-organic_framework'
from public.objets o
where o.nom = 'Le récolteur d''eau à énergie solaire'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Metal-organic_framework');

insert into public.sources (objet_id, title, url)
select o.id, 'Poliomyélite — Wikipédia', 'https://fr.wikipedia.org/wiki/Poliomy%C3%A9lite'
from public.objets o
where o.nom = 'Le vaccin contre la polio'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Poliomy%C3%A9lite');

insert into public.sources (objet_id, title, url)
select o.id, 'Xénobot — Wikipédia', 'https://fr.wikipedia.org/wiki/X%C3%A9nobot'
from public.objets o
where o.nom = 'La cellule organique qui se réplique (xénobot)'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/X%C3%A9nobot');

insert into public.sources (objet_id, title, url)
select o.id, 'RTS,S — Wikipédia', 'https://fr.wikipedia.org/wiki/RTS,S'
from public.objets o
where o.nom = 'Le vaccin contre le paludisme (malaria)'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/RTS,S');

insert into public.sources (objet_id, title, url)
select o.id, 'Necrobotics — Wikipedia', 'https://en.wikipedia.org/wiki/Necrobotics'
from public.objets o
where o.nom = 'Le robot araignée (nécrobotique)'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://en.wikipedia.org/wiki/Necrobotics');

insert into public.sources (objet_id, title, url)
select o.id, 'Droit à un environnement sain — Wikipédia', 'https://fr.wikipedia.org/wiki/Droit_%C3%A0_un_environnement_sain'
from public.objets o
where o.nom = 'La charte du droit humain à un environnement sain'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Droit_%C3%A0_un_environnement_sain');

insert into public.sources (objet_id, title, url)
select o.id, 'AlphaFold — Wikipédia', 'https://fr.wikipedia.org/wiki/AlphaFold'
from public.objets o
where o.nom = 'La séquence génique des protéines (AlphaFold)'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/AlphaFold');

insert into public.sources (objet_id, title, url)
select o.id, 'Experimental Advanced Superconducting Tokamak — Wikipédia', 'https://fr.wikipedia.org/wiki/Experimental_Advanced_Superconducting_Tokamak'
from public.objets o
where o.nom = 'Le soleil artificiel (Artificial Sun)'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Experimental_Advanced_Superconducting_Tokamak');

insert into public.sources (objet_id, title, url)
select o.id, 'Bison d''Europe — Wikipédia', 'https://fr.wikipedia.org/wiki/Bison_d%27Europe'
from public.objets o
where o.nom = 'Le retour du bison d''Europe'
  and not exists (select 1 from public.sources s where s.objet_id = o.id and s.url = 'https://fr.wikipedia.org/wiki/Bison_d%27Europe');

commit;
