update pick
set
  invalidated_at = :invalidated_at::int
, invalidated_reason = :invalidated_reason::text
where id = :pick_id
  and player_id = :player_id
  and game_id = :game_id
  and invalidated_at is null
returning id
;
