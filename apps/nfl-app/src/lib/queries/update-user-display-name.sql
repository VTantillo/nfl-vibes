update user
set
  display_name = :display_name
, updated_at = unixepoch()
where id = :user_id
;
