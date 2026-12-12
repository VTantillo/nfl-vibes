update player
set invite_token_hash = null
where id = :player_id
  and invite_token_hash = :expected_invite_hash
returning id
;
