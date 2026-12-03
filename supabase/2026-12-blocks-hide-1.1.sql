-- Sift 1.1: blocking someone hides what they already sent you (App Store 1.2).
-- Before this, a block stopped new decks (deck_sends insert uses not_blocked) but
-- decks already in "Decks for you", and their results on your decks, stayed visible.
-- Both read policies now skip rows across a block, in either direction. Applies to
-- every app version at once, since the app just reads these tables.

drop policy if exists "see own sends" on public.deck_sends;
create policy "see own sends" on public.deck_sends for select
  using ((auth.uid() = sender or auth.uid() = recipient) and public.not_blocked(sender, recipient));

drop policy if exists "read results" on public.deck_results;
create policy "read results" on public.deck_results for select
  using (
    auth.uid() = swiper
    or (auth.uid() = (select d.owner from public.decks d where d.id = deck_results.deck_id)
        and public.not_blocked(swiper, auth.uid()))
  );
