-- demo.sql : complète la base pour visiter le train en entier (8 wagons, de 2006 à 2046).
--
-- À lancer dans Supabase : SQL Editor → New query → coller tout ce fichier → Run.
-- On peut le relancer sans risque : rien n'est ajouté en double.
--
-- Les wagons et les inventions du futur (2027-2046) sont IMAGINÉS : periode = 'futur',
-- sans source. Le site les affiche comme tels (« Imaginé »). Ils viennent de src/mock.js.

begin;

-- 1. Le dernier wagon réel va jusqu'à 2026 (le sujet : inventions réelles de 2006 à 2026)
update public.wagons set fin = 2026 where ordre = 4;

-- 2. Le LHC est au milieu de l'allée : on le met contre la paroi, à la place libre du wagon 1
update public.objets set position_x = -5, position_y = 0, position_z = -1.6
where nom = 'Le Grand collisionneur de hadrons (LHC)';

-- 3. Les 4 wagons du futur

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

-- 4. Leurs inventions imaginées (3 par wagon), placées le long des parois

-- Wagon 5 (2027-2031) : De l'eau et des mots pour tous

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La membrane solaire dessalinisante', 2028,
  array['Coopérative internationale de recherche sur l''eau'],
  'Une simple toile posée au soleil transforme l''eau de mer en eau potable, sans électricité. Des villages côtiers du monde entier deviennent autonomes en eau.',
  'futur', -5, 0, -1.6
from public.wagons w
where w.ordre = 5
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'La membrane solaire dessalinisante');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le traducteur de poche hors ligne', 2029,
  array['Réseau de bibliothèques publiques européennes'],
  'Un petit appareil traduit en temps réel plus de 200 langues, sans connexion internet. Il devient l''outil préféré des voyageurs du tunnel sous la Manche.',
  'futur', 0, 0, 1.6
from public.wagons w
where w.ordre = 5
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'Le traducteur de poche hors ligne');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le béton qui respire', 2031,
  array['Alliance des écoles de génie civil'],
  'Ce béton absorbe le CO₂ de l''air pendant toute sa vie. Chaque nouveau bâtiment aide à nettoyer l''atmosphère au lieu de la polluer.',
  'futur', 5, 0, -1.6
from public.wagons w
where w.ordre = 5
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'Le béton qui respire');

-- Wagon 6 (2032-2036) : Soigner et habiter autrement

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le vaccin universel contre la grippe', 2032,
  array['Consortium mondial de santé publique'],
  'Une seule injection protège contre toutes les grippes, y compris les nouvelles. Les épidémies saisonnières deviennent un souvenir.',
  'futur', -5, 0, -1.6
from public.wagons w
where w.ordre = 6
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'Le vaccin universel contre la grippe');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La batterie en algues', 2034,
  array['Laboratoires citoyens de l''énergie'],
  'Fabriquée à partir d''algues cultivées, cette batterie se recycle entièrement en engrais. Les vieilles piles nourrissent les potagers.',
  'futur', 0, 0, 1.6
from public.wagons w
where w.ordre = 6
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'La batterie en algues');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La base lunaire internationale', 2036,
  array['Agences spatiales du monde entier'],
  'Une station permanente ouvre sur la Lune, partagée par tous les pays. Des écoles y envoient des expériences conçues par leurs élèves.',
  'futur', 5, 0, -1.6
from public.wagons w
where w.ordre = 6
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'La base lunaire internationale');

-- Wagon 7 (2037-2041) : Réparer la planète

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le plastique qui se composte en 30 jours', 2038,
  array['Réseau européen de chimie verte'],
  'Aussi solide que le plastique d''avant, il disparaît en un mois dans un composteur. Les océans commencent enfin à se vider de leurs déchets.',
  'futur', -5, 0, -1.6
from public.wagons w
where w.ordre = 7
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'Le plastique qui se composte en 30 jours');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'La première centrale à fusion sur le réseau', 2040,
  array['Coopération internationale pour la fusion'],
  'Pour la première fois, l''électricité d''une centrale à fusion arrive dans les foyers. Une énergie abondante, sans CO₂ et presque sans déchets.',
  'futur', 0, 0, 1.6
from public.wagons w
where w.ordre = 7
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'La première centrale à fusion sur le réseau');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Les récifs coralliens régénérés', 2041,
  array['Observatoires marins du Pacifique'],
  'Des coraux plus résistants à la chaleur repeuplent les récifs abîmés. Les poissons reviennent, et avec eux les pêcheurs locaux.',
  'futur', 5, 0, -1.6
from public.wagons w
where w.ordre = 7
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'Les récifs coralliens régénérés');

-- Wagon 8 (2042-2046) : Relier l'Humanité

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'L''œil artificiel', 2043,
  array['Hôpitaux universitaires associés'],
  'Une petite caméra reliée au cerveau rend la vue aux personnes aveugles. Elle est remboursée partout dans le monde.',
  'futur', -5, 0, -1.6
from public.wagons w
where w.ordre = 8
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'L''œil artificiel');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le train à lévitation intercontinental', 2044,
  array['Union ferroviaire mondiale'],
  'Un train flotte au-dessus des rails grâce à des aimants et relie Lisbonne à Pékin en une journée. Le voyage devient aussi rapide que l''avion, sans le bruit.',
  'futur', 0, 0, 1.6
from public.wagons w
where w.ordre = 8
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'Le train à lévitation intercontinental');

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
select w.id, 'Le Musée-Train des réussites', 2046,
  array['Des équipes de la Nuit de l''Info'],
  'Un musée en forme de train, ouvert à tous, qui raconte quarante ans de réussites humaines. Vous êtes à bord !',
  'futur', 5, 0, -1.6
from public.wagons w
where w.ordre = 8
  and not exists (select 1 from public.objets o where o.wagon_id = w.id and o.nom = 'Le Musée-Train des réussites');

commit;

-- 5. Le modèle 3D de chaque wagon : wagon-1.glb … wagon-8.glb, un décor par époque, fabriqués par
--    design/wagon_origin/exporter_wagons_epoques.py et envoyés dans le bucket « modeles ».
--    Seulement s'ils sont dans le bucket : retirer les deux tirets au début de la ligne ci-dessous, puis Run.
-- update public.wagons set modele_path = 'wagon-' || ordre || '.glb';
