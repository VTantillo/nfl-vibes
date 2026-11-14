select
  g.id as game_id
, g.season
, g.week
, g.home_team_id
, g.away_team_id
, gr.id as result_id
, gr.home_score
, gr.away_score
, gr.winning_team_id
, h_team.name as home_team_name
, h_team.abreviation as home_team_abbreviation
, a_team.name as away_team_name
, a_team.abreviation as away_team_abbreviation
, w_team.name as winning_team_name
, w_team.abreviation as winning_team_abbreviation
from ref_game g
join game_result  gr on gr.game_id =  g.id
join ref_team h_team on  h_team.id =  g.home_team_id
join ref_team a_team on  a_team.id =  g.away_team_id
join ref_team w_team on  w_team.id = gr.winning_team_id
;
