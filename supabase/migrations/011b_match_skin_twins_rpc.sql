-- Optional RPC for pgvector twin matching (safe if extension already enabled)

create or replace function public.match_skin_twins(
  query_embedding vector(384),
  match_user_id uuid,
  match_count int default 5
)
returns table (
  id uuid,
  user_id uuid,
  skin_type text,
  concerns text[],
  skin_tone text,
  climate text,
  budget text,
  age int,
  similarity float
)
language sql
stable
as $$
  select
    sp.id,
    sp.user_id,
    sp.skin_type,
    sp.concerns,
    sp.skin_tone,
    sp.climate,
    sp.budget,
    sp.age,
    (1 - (sp.embedding <=> query_embedding))::float as similarity
  from public.skin_profiles sp
  where sp.user_id <> match_user_id
    and sp.embedding is not null
  order by sp.embedding <=> query_embedding
  limit match_count;
$$;
