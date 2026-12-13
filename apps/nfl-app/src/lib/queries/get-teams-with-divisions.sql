select
  d.id as division_id
, d.name as division_name
, d.conference as conference
, t.id as team_id
, t.short_name as short_name
, t.name as full_name
from ref_division d
join ref_division_team dt on dt.division_id = d.id
join ref_team t on t.id = dt.team_id
where d.id is not null
  and t.id is not null
order by d.conference, d.name, t.id
;
