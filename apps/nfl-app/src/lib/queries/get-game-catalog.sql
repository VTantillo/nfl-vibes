select
  g.id as game_id
, g.season
, g.week
, h_team.short_name as home_name
, a_team.short_name as away_name
, gr.result_status
, gr.home_score
, gr.away_score
, w_team.short_name as winning_name
from ref_game g
left join game_result gr on gr.id = g.id
left join ref_team h_team on h_team.id = g.home_team_id
left join ref_team a_team on a_team.id = g.away_team_id
left join ref_team w_team on w_team.id = gr.winning_team_id
order by g.season, g.week is null, g.week, g.id
;
