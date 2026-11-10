-- get_scores
select
  week
, seasson as season
, concat
  ( lpad( h_team.abreviation, 3, ' '), ' ', lpad(gr.home_score::text, 3, ' '), ' - '
  , rpad(gr.away_score::text, 3, ' '), ' ', rpad( a_team.abreviation, 3, ' ')
  ) as score_line
, w_team.name as winner
from ref_game g
join game_result  gr on gr.game_id =  g.id
join ref_team h_team on  h_team.id =  g.home_team_id
join ref_team a_team on  a_team.id =  g.away_team_id
join ref_team w_team on  w_team.id = gr.winning_team_id
;
