select
  week
, printf
  ( '%3s %3d - %-3d %-3s'
  , h_team.abreviation, gr.home_score, gr.away_score, a_team.abreviation
  ) as score_line
, w_team.name as winner
from ref_game g
join game_result  gr on gr.game_id =  g.id
join ref_team h_team on  h_team.id =  g.home_team_id
join ref_team a_team on  a_team.id =  g.away_team_id
join ref_team w_team on  w_team.id = gr.winning_team_id
;
