select
  g.week
, json_group_array
  ( json_object
    ( 'gameId', g.id
    , 'homeTeam', h_team.abreviation
    , 'awayTeam', a_team.abreviation
    , 'homeScore', gr.home_score
    , 'awayScore', gr.away_score
    , 'winner', w_team.abreviation
    )
  ) as games
from ref_game g
join game_result  gr on gr.game_id =  g.id
join ref_team h_team on  h_team.id =  g.home_team_id
join ref_team a_team on  a_team.id =  g.away_team_id
join ref_team w_team on  w_team.id = gr.winning_team_id
group by g.week
order by g.week
;
