select
  g.id
, g.week
, gr.result_status
, h_team.id as home_id
, h_team.short_name as home_team
, gr.home_score
, a_team.id as away_id
, a_team.short_name as away_team
, gr.away_score
, w_team.id as winning_id
, w_team.short_name as winning_team
from ref_game g
join game_result gr on gr.id = g.id
join ref_team h_team on h_team.id = g.home_team_id
join ref_team a_team on a_team.id = g.away_team_id
left join ref_team w_team on w_team.id = gr.winning_team_id
;
