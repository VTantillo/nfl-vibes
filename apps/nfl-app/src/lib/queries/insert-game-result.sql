insert into game_result (id, winning_team_id, home_score, away_score, result_status)
values (:game_id, :winning_team_id, :home_score::int, :away_score::int, :result_status::text)
;
