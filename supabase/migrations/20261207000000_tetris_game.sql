-- SPEC 07: CAÍDA (placeholder) pasa a ser TETRIS jugable.
-- scores.game_id referencia games(id) sin "on update cascade": si hubiera puntajes
-- de caida, cambiar el id fallaría, así que se aborta con un mensaje claro.

do $$
begin
  if exists (select 1 from public.scores where game_id = 'caida') then
    raise exception 'Hay puntajes de caida: no se puede cambiar el id';
  end if;
end $$;

update public.games
set id    = 'tetris',
    title = 'TETRIS',
    short = 'Encaja las piezas antes de que el techo te aplaste.',
    long  = 'Piezas geométricas descienden desde la oscuridad, incluida una misteriosa pieza tuerca con el centro hueco. Rótalas, encástralas y limpia líneas para sobrevivir. Cada 10 líneas sube el nivel y la caída se acelera.',
    cover = 'cover-tetris'
where id = 'caida';
