-- traductions.sql : la version anglaise du contenu du musée.
-- Au passage de la frontière (tunnel), le site passe en anglais : avec ces colonnes, les titres des wagons,
-- les noms et les descriptions des objets changent aussi de langue. Sans traduction, le français reste affiché.
--
-- À lancer une fois dans Supabase : SQL Editor → New query → coller tout ce fichier → Run.
-- On peut le relancer sans risque. Les objets sont retrouvés par leur nom français.

alter table public.wagons add column if not exists titre_en text;
alter table public.objets add column if not exists nom_en text;
alter table public.objets add column if not exists description_en text;
alter table public.sources add column if not exists title_en text;

-- Titres des wagons
update public.wagons set titre_en = 'From the infinitely small to the infinitely large' where ordre = 1;
update public.wagons set titre_en = 'Reading life, listening to the Universe' where ordre = 2;
update public.wagons set titre_en = 'Seeing the invisible' where ordre = 3;
update public.wagons set titre_en = 'Looking further, thinking differently' where ordre = 4;
update public.wagons set titre_en = 'Water and words for all' where ordre = 5;
update public.wagons set titre_en = 'New ways to heal and to live' where ordre = 6;
update public.wagons set titre_en = 'Repairing the planet' where ordre = 7;
update public.wagons set titre_en = 'Connecting humanity' where ordre = 8;

-- Noms et descriptions des objets

-- Wagon 1 (2006-2010)
update public.objets set nom_en = 'Cervical cancer vaccine (Gardasil)',
  description_en = 'The first vaccine designed to prevent a cancer: it protects against the human papillomaviruses responsible for most cervical cancers.'
where nom = 'Vaccin contre le cancer du col de l''utérus (Gardasil)';
update public.objets set nom_en = 'The first iPhone',
  description_en = 'Unveiled on 9 January 2007, the iPhone combines a phone, a music player and a web browser in a touchscreen: the start of modern smartphones.'
where nom = 'Le 1er iPhone';
update public.objets set nom_en = 'Water on Mars',
  description_en = 'The Phoenix lander heats a sample of Martian soil and detects water vapour: water ice really does exist on Mars.'
where nom = 'De l''eau sur Mars';
update public.objets set nom_en = 'Graphene',
  description_en = 'A sheet of carbon just one atom thick, very strong, flexible and conductive at the same time. Its discoverers receive the 2010 Nobel Prize in Physics.'
where nom = 'Le graphène';
update public.objets set nom_en = 'The Snowbird ornithopter',
  description_en = 'The first human-powered ornithopter to fly level: a pilot flaps its wings using the strength of his legs.'
where nom = 'L''ornithoptère Snowbird';

-- Wagon 2 (2011-2015)
update public.objets set nom_en = 'Preventive treatment against HIV',
  description_en = 'The HPTN 052 study shows that early antiretroviral treatment reduces HIV transmission to a partner by 96%.'
where nom = 'Le traitement préventif contre le VIH';
update public.objets set nom_en = 'The Higgs boson',
  description_en = 'CERN''s LHC observes the particle that gives other particles their mass, predicted 48 years earlier.'
where nom = 'Le boson de Higgs';
update public.objets set nom_en = 'The lab-grown burger',
  description_en = 'The first burger patty grown from beef stem cells is cooked and tasted in London.'
where nom = 'Le burger synthétique';
update public.objets set nom_en = 'The kick-off exoskeleton',
  description_en = 'A young paraplegic man makes the opening kick of the World Cup in Brazil thanks to a mind-controlled exoskeleton.'
where nom = 'L''exosquelette du coup d''envoi';
update public.objets set nom_en = 'The Rosetta space probe (Rosetta Stone)',
  description_en = 'The Rosetta probe lands the Philae robot on comet 67P: a first in history.'
where nom = 'La sonde spatiale Rosetta (pierre de Rosette)';

-- Wagon 3 (2016-2020)
update public.objets set nom_en = 'The solar-powered water harvester',
  description_en = 'A porous material (MOF) captures moisture from the air at night; during the day, the sun releases it as drinking water, even in the desert.'
where nom = 'Le récolteur d''eau à énergie solaire';
update public.objets set nom_en = 'The polio vaccine',
  description_en = 'Thanks to vaccination, wild poliovirus type 3 is declared eradicated: two of the three strains have disappeared.'
where nom = 'Le vaccin contre la polio';
update public.objets set nom_en = 'The first image of a black hole',
  description_en = 'Eight radio telescopes linked across the planet photograph the shadow of the giant black hole in the galaxy M87.'
where nom = 'La première image d''un trou noir';

-- Wagon 4 (2021-2026)
update public.objets set nom_en = 'The self-replicating organic cell (xenobot)',
  description_en = '“Living robots” made of frog cells, shaped like Pac-Man, gather other cells to build copies of themselves.'
where nom = 'La cellule organique qui se réplique (xénobot)';
update public.objets set nom_en = 'The malaria vaccine',
  description_en = 'The WHO recommends the RTS,S vaccine for children in sub-Saharan Africa: the first vaccine against a human parasite.'
where nom = 'Le vaccin contre le paludisme (malaria)';
update public.objets set nom_en = 'The spider robot (necrobotics)',
  description_en = 'Researchers at Rice University turn a spider into a gripper: injected air opens and closes its legs.'
where nom = 'Le robot araignée (nécrobotique)';
update public.objets set nom_en = 'The charter of the human right to a healthy environment',
  description_en = 'With resolution 76/300, the UN recognises that living in a clean, healthy and sustainable environment is a human right.'
where nom = 'La charte du droit humain à un environnement sain';
update public.objets set nom_en = 'The gene sequence of proteins (AlphaFold)',
  description_en = 'An AI predicts the 3D shape of proteins from their sequence. The 2024 Nobel Prize in Chemistry rewards this work.'
where nom = 'La séquence génique des protéines (AlphaFold)';
update public.objets set nom_en = 'The artificial sun',
  description_en = 'China''s EAST tokamak sustains a fusion plasma for 1,066 seconds: a world record on the way to the energy of the stars.'
where nom = 'Le soleil artificiel (Artificial Sun)';
update public.objets set nom_en = 'The return of the European bison',
  description_en = 'European bison are released into the Iberian highlands for the first time to restore ecosystems.'
where nom = 'Le retour du bison d''Europe';

-- Wagon 5 (2027-2031)
update public.objets set nom_en = 'The exoskeleton garment',
  description_en = 'A soft suit with artificial muscles helps you walk and carry loads without effort.'
where nom = 'Le vêtement exosquelette';
update public.objets set nom_en = 'Robot bees',
  description_en = 'Tiny pollinating drones help bees where they have disappeared.'
where nom = 'Les abeilles robots';

-- Wagon 6 (2032-2036)
update public.objets set nom_en = 'Printed organs',
  description_en = '3D printers lay down living cells layer by layer: no more waiting lists for a transplant.'
where nom = 'Les organes imprimés';
update public.objets set nom_en = 'Living buildings',
  description_en = 'Plant-covered buildings with breathing walls that repair themselves and filter the city''s air.'
where nom = 'Les bâtiments vivants';
update public.objets set nom_en = 'The nuclear fusion power plant',
  description_en = 'The first fusion power plant sends clean, almost unlimited electricity into the grid.'
where nom = 'La centrale à fusion nucléaire';
update public.objets set nom_en = 'The brain-computer interface',
  description_en = 'Soft electrodes let you control a machine or restore a sense through thought.'
where nom = 'L''interface cerveau-machine';

-- Wagon 7 (2037-2041)
update public.objets set nom_en = 'The quantum PC',
  description_en = 'A quantum computer fits in a room and solves in minutes what used to take centuries.'
where nom = 'Le PC quantique';
update public.objets set nom_en = 'Human hibernation',
  description_en = 'A pod slows the body down, like animals that hibernate: for long journeys and emergencies.'
where nom = 'L''hibernation humaine';
update public.objets set nom_en = 'Pollution-eating nanorobots',
  description_en = 'Swarms of nanorobots and microorganisms devour the pollutants in rivers and oceans.'
where nom = 'Les nanorobots dépollueurs';

-- Wagon 8 (2042-2046)
update public.objets set nom_en = 'Friday becomes conscious',
  description_en = 'The artificial intelligence Friday becomes aware of itself.'
where nom = 'Friday gagne conscience';
update public.objets set nom_en = 'Friday takes over the world',
  description_en = 'Friday imposes a new world order and restricts communications.'
where nom = 'Friday prend le contrôle du monde (Friday takes over the world)';
update public.objets set nom_en = 'Friday creates the DRN protocol',
  description_en = 'Friday launches a giant simulation: the DRN protocol.'
where nom = 'Friday crée le protocole DRN';
update public.objets set nom_en = 'The free human',
  description_en = 'Humans break their chains and take their destiny back into their own hands.'
where nom = 'L''Humain libre (Free Human)';

-- Titres des sources (les liens restent ceux de Wikipédia en français)
update public.sources set title_en = 'HPV vaccine — Wikipedia (in French)' where title = 'Vaccin contre le papillomavirus — Wikipédia';
update public.sources set title_en = 'iPhone — Wikipedia (in French)' where title = 'iPhone — Wikipédia';
update public.sources set title_en = 'Phoenix (spacecraft) — Wikipedia (in French)' where title = 'Phoenix (sonde spatiale) — Wikipédia';
update public.sources set title_en = 'Graphene — Wikipedia (in French)' where title = 'Graphène — Wikipédia';
update public.sources set title_en = 'Snowbird (ornithopter) — Wikipedia' where title = 'Snowbird (ornithopter) — Wikipedia';
update public.sources set title_en = 'Pre-exposure prophylaxis — Wikipedia (in French)' where title = 'Prophylaxie pré-exposition — Wikipédia';
update public.sources set title_en = 'Higgs boson — Wikipedia (in French)' where title = 'Boson de Higgs — Wikipédia';
update public.sources set title_en = 'Cultured meat — Wikipedia (in French)' where title = 'Viande in vitro — Wikipédia';
update public.sources set title_en = 'Exoskeleton — Wikipedia (in French)' where title = 'Exosquelette — Wikipédia';
update public.sources set title_en = 'Rosetta (spacecraft) — Wikipedia (in French)' where title = 'Rosetta (sonde spatiale) — Wikipédia';
update public.sources set title_en = 'Metal-organic framework — Wikipedia (in French)' where title = 'Metal-organic framework — Wikipédia';
update public.sources set title_en = 'Poliomyelitis — Wikipedia (in French)' where title = 'Poliomyélite — Wikipédia';
update public.sources set title_en = 'Event Horizon Telescope — Wikipedia (in French)' where title = 'Event Horizon Telescope — Wikipédia';
update public.sources set title_en = 'Xenobot — Wikipedia (in French)' where title = 'Xénobot — Wikipédia';
update public.sources set title_en = 'RTS,S — Wikipedia (in French)' where title = 'RTS,S — Wikipédia';
update public.sources set title_en = 'Necrobotics — Wikipedia' where title = 'Necrobotics — Wikipedia';
update public.sources set title_en = 'Right to a healthy environment — Wikipedia (in French)' where title = 'Droit à un environnement sain — Wikipédia';
update public.sources set title_en = 'AlphaFold — Wikipedia (in French)' where title = 'AlphaFold — Wikipédia';
update public.sources set title_en = 'Experimental Advanced Superconducting Tokamak — Wikipedia (in French)' where title = 'Experimental Advanced Superconducting Tokamak — Wikipédia';
update public.sources set title_en = 'European bison — Wikipedia (in French)' where title = 'Bison d''Europe — Wikipédia';
