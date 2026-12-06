-- KADEME Kapışması: çevrimiçi yarışmanın sunucu tarafı (Supabase / PostgreSQL)
-- Supabase panelinde SQL Editor'e yapıştırıp bir kez çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Yönetici şifresi bu dosyada YOKTUR; ayrı bir komutla (README'deki "Yarışma" bölümü) ayarlanır.

create extension if not exists pgcrypto with schema extensions;

-- Doğru cevaplar, oyuncu anahtarları ve yönetici şifresi dışarıya kapalı şemada tutulur.
create schema if not exists gizli;
revoke all on schema gizli from public;
revoke all on schema gizli from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tablolar

create table if not exists public.yarisma_durum (
  id smallint primary key default 1 check (id = 1),
  oyun_id uuid not null default gen_random_uuid(),
  durum text not null default 'kapali' check (durum in ('kapali', 'bekleme', 'tur', 'ara', 'bitti')),
  tur int not null default 0,
  tur_sayisi int not null default 3,
  sure_sn int not null default 120,
  soru jsonb,
  cevap jsonb,
  tur_baslangic timestamptz,
  tur_bitis timestamptz,
  guncelleme timestamptz not null default now()
);
insert into public.yarisma_durum (id) values (1) on conflict (id) do nothing;

create table if not exists public.yarisma_oyuncu (
  id uuid primary key default gen_random_uuid(),
  oyun_id uuid not null,
  ad text not null check (char_length(ad) between 2 and 20),
  puan int not null default 0,
  dogru int not null default 0,
  seri int not null default 0,
  son_tur int not null default 0,
  son_dogru boolean,
  son_puan int not null default 0,
  son_sure_ms int,
  katilim timestamptz not null default now()
);
create unique index if not exists yarisma_oyuncu_ad on public.yarisma_oyuncu (oyun_id, lower(ad));
-- aktif: sayfası açık mı (kapatan sıralamadan geçici düşer); son_cevap ve son_sapma tur bitince açıklanır
alter table public.yarisma_oyuncu add column if not exists aktif boolean not null default true;
alter table public.yarisma_oyuncu add column if not exists son_cevap numeric;
alter table public.yarisma_oyuncu add column if not exists son_sapma numeric;

create table if not exists gizli.oyuncu_anahtar (
  oyuncu_id uuid primary key references public.yarisma_oyuncu (id) on delete cascade,
  anahtar uuid not null default gen_random_uuid()
);

create table if not exists gizli.cevap (
  oyun_id uuid not null,
  tur int not null,
  cevap jsonb not null,
  primary key (oyun_id, tur)
);

create table if not exists gizli.ayar (
  id smallint primary key default 1 check (id = 1),
  sifre_hash text,
  hatali int not null default 0,
  kilit timestamptz
);
insert into gizli.ayar (id) values (1) on conflict (id) do nothing;

-- Sayfası açık olan yarışmacı birkaç saniyede bir "buradayım" der
create table if not exists gizli.nabiz (
  oyuncu_id uuid primary key references public.yarisma_oyuncu (id) on delete cascade,
  zaman timestamptz not null default now()
);

-- Turdaki cevaplar; puanlar tur bitince skor tablosuna işlenir (tur sürerken kimse başkasının cevabını göremez)
create table if not exists gizli.yanit (
  oyun_id uuid not null,
  tur int not null,
  oyuncu_id uuid not null references public.yarisma_oyuncu (id) on delete cascade,
  deger numeric not null,
  sapma numeric not null,
  tam boolean not null,
  puan int not null,
  ms int not null,
  primary key (oyun_id, tur, oyuncu_id)
);

alter table gizli.oyuncu_anahtar enable row level security;
alter table gizli.cevap enable row level security;
alter table gizli.ayar enable row level security;
alter table gizli.nabiz enable row level security;
alter table gizli.yanit enable row level security;

-- Herkes durumu ve skor tablosunu okuyabilir; yazma yalnız aşağıdaki fonksiyonlarla yapılır.
alter table public.yarisma_durum enable row level security;
alter table public.yarisma_oyuncu enable row level security;
drop policy if exists "yarisma_durum_okuma" on public.yarisma_durum;
create policy "yarisma_durum_okuma" on public.yarisma_durum for select using (true);
drop policy if exists "yarisma_oyuncu_okuma" on public.yarisma_oyuncu;
create policy "yarisma_oyuncu_okuma" on public.yarisma_oyuncu for select using (true);
revoke insert, update, delete on public.yarisma_durum, public.yarisma_oyuncu from anon, authenticated;
grant select on public.yarisma_durum, public.yarisma_oyuncu to anon, authenticated;

-- Canlı güncelleme (Realtime)
do $$
begin
  begin
    alter publication supabase_realtime add table public.yarisma_durum;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.yarisma_oyuncu;
  exception when duplicate_object then null;
  end;
end $$;

-- ---------------------------------------------------------------------------
-- Yardımcılar

-- Yönetici şifresini denetler; doğruysa null, değilse hata metni döner.
-- Hata fırlatmaz: hatalı deneme sayacı kalıcı olsun diye (5 hatalı denemede 10 dakika kilit).
create or replace function gizli.yonetici_kontrol(p_sifre text) returns text
language plpgsql security definer set search_path = gizli, extensions, public as $$
declare
  a gizli.ayar;
begin
  select * into a from gizli.ayar where id = 1 for update;
  if not found or a.sifre_hash is null then
    return 'Yönetici şifresi henüz ayarlanmamış.';
  end if;
  if a.kilit is not null and a.kilit > now() then
    return 'Çok fazla hatalı deneme. ' || ceil(extract(epoch from a.kilit - now()) / 60)::int || ' dakika sonra tekrar deneyin.';
  end if;
  if extensions.crypt(coalesce(p_sifre, ''), a.sifre_hash) = a.sifre_hash then
    update gizli.ayar set hatali = 0, kilit = null where id = 1;
    return null;
  end if;
  if a.hatali + 1 >= 5 then
    update gizli.ayar set hatali = 0, kilit = now() + interval '10 minutes' where id = 1;
  else
    update gizli.ayar set hatali = a.hatali + 1, kilit = null where id = 1;
  end if;
  return 'Şifre yanlış.';
end $$;

-- Süresi dolan turu kapatır ve doğru cevabı açıklar.
create or replace function gizli.turu_kapat() returns void
language plpgsql security definer set search_path = gizli, public as $$
declare
  d public.yarisma_durum;
begin
  select * into d from public.yarisma_durum where id = 1 for update;
  if d.durum <> 'tur' then
    return;
  end if;
  -- Cevap verenlerin puanı skor tablosuna işlenir; cevap vermeyenin serisi sıfırlanır
  update public.yarisma_oyuncu o
     set puan = o.puan + y.puan, dogru = o.dogru + case when y.tam then 1 else 0 end,
         seri = case when y.tam then o.seri + 1 else 0 end,
         son_dogru = y.tam, son_puan = y.puan, son_cevap = y.deger, son_sapma = y.sapma, son_sure_ms = y.ms
    from gizli.yanit y
   where y.oyuncu_id = o.id and y.oyun_id = d.oyun_id and y.tur = d.tur;
  update public.yarisma_oyuncu o
     set seri = 0, son_dogru = null, son_puan = 0, son_cevap = null, son_sapma = null, son_sure_ms = null
   where o.oyun_id = d.oyun_id and o.son_tur < d.tur;
  update public.yarisma_durum
     set durum = case when d.tur >= d.tur_sayisi then 'bitti' else 'ara' end,
         cevap = (select c.cevap from gizli.cevap c where c.oyun_id = d.oyun_id and c.tur = d.tur),
         guncelleme = now()
   where id = 1;
end $$;

-- 30 saniyedir haber alınamayan yarışmacı sıralamadan geçici düşer; sayfasına dönünce geri gelir.
-- Ardından sayfası açık olan herkes cevap verdiyse tur hemen kapanır.
-- Çağıran işlem yarisma_durum satırını kilitlemiş olmalı.
create or replace function gizli.denetle() returns void
language plpgsql security definer set search_path = gizli, public as $$
declare
  d public.yarisma_durum;
begin
  select * into d from public.yarisma_durum where id = 1;
  update public.yarisma_oyuncu o set aktif = false
   where o.oyun_id = d.oyun_id and o.aktif
     and not exists (select 1 from gizli.nabiz n where n.oyuncu_id = o.id and n.zaman > now() - interval '30 seconds');
  if d.durum = 'tur'
     and exists (select 1 from public.yarisma_oyuncu o where o.oyun_id = d.oyun_id and o.aktif)
     and not exists (select 1 from public.yarisma_oyuncu o where o.oyun_id = d.oyun_id and o.aktif and o.son_tur < d.tur) then
    perform gizli.turu_kapat();
  end if;
end $$;

revoke all on all functions in schema gizli from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Herkese açık fonksiyonlar

create or replace function public.yarisma_saat() returns timestamptz
language sql stable as $$ select now() $$;

create or replace function public.yarisma_katil(p_ad text) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  d public.yarisma_durum;
  v_ad text := btrim(regexp_replace(coalesce(p_ad, ''), '\s+', ' ', 'g'));
  o_id uuid;
  k uuid;
begin
  select * into d from public.yarisma_durum where id = 1;
  if d.durum = 'kapali' then
    return json_build_object('ok', false, 'hata', 'Yarışma henüz açılmadı. Yönetici yarışmayı açınca katılabilirsiniz.');
  end if;
  if d.durum = 'bitti' then
    return json_build_object('ok', false, 'hata', 'Yarışma bitti.');
  end if;
  if char_length(v_ad) < 2 or char_length(v_ad) > 20 then
    return json_build_object('ok', false, 'hata', 'Ad 2 ile 20 karakter arasında olmalı.');
  end if;
  if exists (select 1 from public.yarisma_oyuncu where oyun_id = d.oyun_id and lower(public.yarisma_oyuncu.ad) = lower(v_ad)) then
    return json_build_object('ok', false, 'hata', 'Bu ad alınmış. Başka bir ad deneyin.');
  end if;
  if (select count(*) from public.yarisma_oyuncu where oyun_id = d.oyun_id) >= 300 then
    return json_build_object('ok', false, 'hata', 'Yarışma dolu.');
  end if;
  insert into public.yarisma_oyuncu (oyun_id, ad) values (d.oyun_id, v_ad) returning id into o_id;
  insert into gizli.oyuncu_anahtar (oyuncu_id) values (o_id) returning anahtar into k;
  insert into gizli.nabiz (oyuncu_id) values (o_id);
  return json_build_object('ok', true, 'oyuncu_id', o_id, 'anahtar', k, 'oyun_id', d.oyun_id);
end $$;

create or replace function public.yarisma_cevapla(p_oyuncu uuid, p_anahtar uuid, p_deger numeric) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  d public.yarisma_durum;
  o public.yarisma_oyuncu;
  v_c jsonb;
  v_a numeric;
  v_tam boolean;
  v_sapma numeric;
  v_yakin numeric;
  v_kalan numeric;
  v_puan int;
  v_ms int;
begin
  if not exists (select 1 from gizli.oyuncu_anahtar where oyuncu_id = p_oyuncu and anahtar = p_anahtar) then
    return json_build_object('ok', false, 'hata', 'Oyuncu bulunamadı. Sayfayı yenileyip yeniden katılın.');
  end if;
  -- Cevaplar sırayla işlenir; tur kapanırken gelen cevap kaybolmaz
  select * into d from public.yarisma_durum where id = 1 for update;
  select * into o from public.yarisma_oyuncu where id = p_oyuncu;
  if o.oyun_id <> d.oyun_id then
    return json_build_object('ok', false, 'hata', 'Bu yarışmaya kayıtlı değilsiniz. Yeniden katılın.');
  end if;
  if d.durum <> 'tur' or now() > d.tur_bitis + interval '2 seconds' then
    return json_build_object('ok', false, 'hata', 'Süre doldu.');
  end if;
  if o.son_tur >= d.tur then
    return json_build_object('ok', false, 'hata', 'Bu turda cevabınızı zaten gönderdiniz.');
  end if;
  if p_deger is null then
    return json_build_object('ok', false, 'hata', 'Bir sayı girin.');
  end if;
  select g.cevap into v_c from gizli.cevap g where g.oyun_id = d.oyun_id and g.tur = d.tur;
  v_a := (v_c ->> 'deger')::numeric;
  v_tam := abs(p_deger - v_a) <= (v_c ->> 'tolerans')::numeric;
  v_sapma := case when v_tam then 0 else abs(p_deger - v_a) / greatest(abs(v_a), 0.000001) end;
  -- Yakınlık: tam doğru 1; sapma arttıkça azalır ama sıfır olmaz (%5 sapma 0,5; %10 sapma 0,33; %20 sapma 0,2)
  v_yakin := case when v_tam then 1 else 1 / (1 + v_sapma / 0.05) end;
  v_kalan := greatest(0, least(1, extract(epoch from d.tur_bitis - now()) / d.sure_sn));
  v_ms := greatest(0, round(extract(epoch from now() - d.tur_baslangic) * 1000))::int;
  -- Puan: yakınlık en çok 600 + hız en çok 400 (yakınlıkla çarpılır) + art arda tam doğruya seri bonusu (100, en çok 300)
  v_puan := ceil(600 * v_yakin)::int + round(400 * v_kalan * v_yakin)::int + case when v_tam then least(o.seri, 3) * 100 else 0 end;
  insert into gizli.yanit (oyun_id, tur, oyuncu_id, deger, sapma, tam, puan, ms)
    values (d.oyun_id, d.tur, p_oyuncu, p_deger, v_sapma, v_tam, v_puan, v_ms);
  update public.yarisma_oyuncu set son_tur = d.tur, aktif = true where id = p_oyuncu;
  insert into gizli.nabiz (oyuncu_id, zaman) values (p_oyuncu, now()) on conflict (oyuncu_id) do update set zaman = now();
  perform gizli.denetle();
  return json_build_object('ok', true, 'tam', v_tam, 'sapma', v_sapma, 'puan', v_puan);
end $$;

-- Sayfası açık yarışmacı 5 saniyede bir çağırır
create or replace function public.yarisma_nabiz(p_oyuncu uuid, p_anahtar uuid) returns json
language plpgsql security definer set search_path = public, gizli as $$
begin
  if not exists (select 1 from gizli.oyuncu_anahtar where oyuncu_id = p_oyuncu and anahtar = p_anahtar) then
    return json_build_object('ok', false, 'hata', 'Oyuncu bulunamadı.');
  end if;
  perform 1 from public.yarisma_durum where id = 1 for update;
  insert into gizli.nabiz (oyuncu_id, zaman) values (p_oyuncu, now()) on conflict (oyuncu_id) do update set zaman = now();
  update public.yarisma_oyuncu set aktif = true where id = p_oyuncu and not aktif;
  perform gizli.denetle();
  return json_build_object('ok', true);
end $$;

-- Süresi dolmuş turu herkes kapatabilir (yönetici sayfası kapalı kalsa da yarışma ilerlesin diye).
create or replace function public.yarisma_sure_doldu() returns void
language plpgsql security definer set search_path = public, gizli as $$
begin
  perform 1 from public.yarisma_durum where id = 1 for update;
  if exists (select 1 from public.yarisma_durum where id = 1 and durum = 'tur' and now() > tur_bitis + interval '2 seconds') then
    perform gizli.turu_kapat();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Yönetici fonksiyonları (her çağrıda şifre denetlenir)

create or replace function public.yarisma_yonetici_giris(p_sifre text) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  h text := gizli.yonetici_kontrol(p_sifre);
begin
  return json_build_object('ok', h is null, 'hata', h);
end $$;

create or replace function public.yarisma_yeni(p_sifre text, p_tur_sayisi int, p_sure_sn int) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  h text := gizli.yonetici_kontrol(p_sifre);
begin
  if h is not null then
    return json_build_object('ok', false, 'hata', h);
  end if;
  if p_tur_sayisi not between 1 and 10 or p_sure_sn not between 30 and 600 then
    return json_build_object('ok', false, 'hata', 'Tur sayısı 1–10, süre 30–600 saniye olmalı.');
  end if;
  delete from public.yarisma_oyuncu where true;
  delete from gizli.cevap where true;
  delete from gizli.yanit where true;
  update public.yarisma_durum
     set oyun_id = gen_random_uuid(), durum = 'bekleme', tur = 0, tur_sayisi = p_tur_sayisi, sure_sn = p_sure_sn,
         soru = null, cevap = null, tur_baslangic = null, tur_bitis = null, guncelleme = now()
   where id = 1;
  return json_build_object('ok', true);
end $$;

create or replace function public.yarisma_tur_baslat(p_sifre text, p_soru jsonb, p_cevap jsonb) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  h text := gizli.yonetici_kontrol(p_sifre);
  d public.yarisma_durum;
begin
  if h is not null then
    return json_build_object('ok', false, 'hata', h);
  end if;
  select * into d from public.yarisma_durum where id = 1 for update;
  if d.durum not in ('bekleme', 'ara') then
    return json_build_object('ok', false, 'hata', 'Şu an yeni tur başlatılamaz.');
  end if;
  if d.tur >= d.tur_sayisi then
    return json_build_object('ok', false, 'hata', 'Bütün turlar oynandı.');
  end if;
  if (p_cevap ->> 'deger') is null or (p_cevap ->> 'tolerans') is null then
    return json_build_object('ok', false, 'hata', 'Cevap eksik.');
  end if;
  insert into gizli.cevap (oyun_id, tur, cevap) values (d.oyun_id, d.tur + 1, p_cevap)
    on conflict (oyun_id, tur) do update set cevap = excluded.cevap;
  update public.yarisma_durum
     set durum = 'tur', tur = d.tur + 1, soru = p_soru, cevap = null,
         tur_baslangic = now(), tur_bitis = now() + make_interval(secs => d.sure_sn), guncelleme = now()
   where id = 1;
  return json_build_object('ok', true);
end $$;

create or replace function public.yarisma_tur_bitir(p_sifre text) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  h text := gizli.yonetici_kontrol(p_sifre);
begin
  if h is not null then
    return json_build_object('ok', false, 'hata', h);
  end if;
  perform gizli.turu_kapat();
  return json_build_object('ok', true);
end $$;

create or replace function public.yarisma_bitir(p_sifre text) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  h text := gizli.yonetici_kontrol(p_sifre);
begin
  if h is not null then
    return json_build_object('ok', false, 'hata', h);
  end if;
  perform gizli.turu_kapat();
  update public.yarisma_durum set durum = 'bitti', guncelleme = now() where id = 1;
  return json_build_object('ok', true);
end $$;

create or replace function public.yarisma_kapat(p_sifre text) returns json
language plpgsql security definer set search_path = public, gizli as $$
declare
  h text := gizli.yonetici_kontrol(p_sifre);
begin
  if h is not null then
    return json_build_object('ok', false, 'hata', h);
  end if;
  delete from public.yarisma_oyuncu where true;
  delete from gizli.cevap where true;
  delete from gizli.yanit where true;
  update public.yarisma_durum
     set durum = 'kapali', tur = 0, soru = null, cevap = null, tur_baslangic = null, tur_bitis = null, guncelleme = now()
   where id = 1;
  return json_build_object('ok', true);
end $$;

grant execute on function
  public.yarisma_saat(), public.yarisma_katil(text), public.yarisma_cevapla(uuid, uuid, numeric), public.yarisma_nabiz(uuid, uuid), public.yarisma_sure_doldu(),
  public.yarisma_yonetici_giris(text), public.yarisma_yeni(text, int, int), public.yarisma_tur_baslat(text, jsonb, jsonb),
  public.yarisma_tur_bitir(text), public.yarisma_bitir(text), public.yarisma_kapat(text)
to anon, authenticated;
