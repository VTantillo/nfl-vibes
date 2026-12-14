update game_result
set
  winning_team_id = :winning_team_id
, home_score = :home_score::int
, away_score = :away_score::int
, result_status = :result_status::text
where id = :game_id
  and home_score = :expected_home_score::int
  and away_score = :expected_away_score::int
  and result_status = :expected_result_status::text
  and winning_team_id is :expected_winning_team_id::nullable(text)
returning id
;
