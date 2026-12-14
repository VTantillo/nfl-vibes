update ref_game
set
  home_team_id = :home_team_id
, away_team_id = :away_team_id
where id = :game_id
  and week is null
;
