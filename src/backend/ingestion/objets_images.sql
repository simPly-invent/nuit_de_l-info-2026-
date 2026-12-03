-- objets_images.sql — ajoute les colonnes d'image à la table `objets`
-- À exécuter une fois dans Supabase : SQL Editor → New query.
-- Sans ces colonnes, l'ingestion importe les objets sans leurs images.

alter table public.objets
  add column if not exists image_url        text,  -- image principale (webp ou svg) dans le bucket nuitdelinfo
  add column if not exists image_thumb_url  text,  -- miniature (webp)
  add column if not exists image_credit     text,  -- "Auteur, licence, via Wikimedia Commons" : à afficher sous l'image
  add column if not exists image_source_url text,  -- page de l'image sur Wikimedia Commons
  add column if not exists image_hash       text;  -- sha256 de l'image d'origine (évite de la retraiter)
