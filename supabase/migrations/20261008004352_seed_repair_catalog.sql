begin;

-- ---------------------------------------------------------------------------
-- Categorías de reparación
-- ---------------------------------------------------------------------------

insert into public.categorias_reparacion (
  nombre,
  orden_visual
)
values
  ('Pantalla', 1),
  ('Batería', 2),
  ('Carga', 3),
  ('Cámaras', 4),
  ('Audio', 5),
  ('Botones', 6),
  ('Software', 7),
  ('Otros', 8);

-- ---------------------------------------------------------------------------
-- Tipos de reparación
-- Cada tipo seleccionado durante una recepción generará un subfolio.
-- ---------------------------------------------------------------------------

with catalogo (
  categoria_nombre,
  nombre,
  orden_visual
) as (
  values
    -- Pantalla
    ('Pantalla', 'Cambio de display', 1),
    ('Pantalla', 'Cambio de cristal', 2),
    ('Pantalla', 'Cambio de touch', 3),
    ('Pantalla', 'Cambio de flex de pantalla', 4),
    ('Pantalla', 'Otro problema de pantalla', 5),

    -- Batería
    ('Batería', 'Cambio de batería', 1),
    ('Batería', 'Batería inflada', 2),
    ('Batería', 'Descarga rápida', 3),
    ('Batería', 'Apagado inesperado', 4),
    ('Batería', 'Otro problema de batería', 5),

    -- Carga
    ('Carga', 'Cambio de centro de carga', 1),
    ('Carga', 'Limpieza de centro de carga', 2),
    ('Carga', 'Cambio de flex de carga', 3),
    ('Carga', 'Carga lenta o intermitente', 4),
    ('Carga', 'Otro problema de carga', 5),

    -- Cámaras
    ('Cámaras', 'Cambio de cámara frontal', 1),
    ('Cámaras', 'Cambio de cámara trasera', 2),
    ('Cámaras', 'Cambio de cristal de cámara', 3),
    ('Cámaras', 'Falla de enfoque o estabilización', 4),
    ('Cámaras', 'Otro problema de cámara', 5),

    -- Audio
    ('Audio', 'Cambio de auricular', 1),
    ('Audio', 'Cambio de altavoz', 2),
    ('Audio', 'Cambio de micrófono', 3),
    ('Audio', 'Falla de audio o conector de audífonos', 4),
    ('Audio', 'Otro problema de audio', 5),

    -- Botones
    ('Botones', 'Reparación de botón de encendido', 1),
    ('Botones', 'Reparación de botones de volumen', 2),
    ('Botones', 'Reparación de botón de inicio', 3),
    ('Botones', 'Reparación de botón de silencio o acción', 4),
    ('Botones', 'Otro problema de botones', 5),

    -- Software
    ('Software', 'Actualización de sistema', 1),
    ('Software', 'Restauración de sistema', 2),
    ('Software', 'Eliminación de virus o malware', 3),
    ('Software', 'Respaldo o recuperación de información', 4),
    ('Software', 'Otro problema de software', 5),

    -- Otros
    ('Otros', 'Daño por humedad', 1),
    ('Otros', 'Reparación de placa lógica', 2),
    ('Otros', 'Cambio de tapa trasera o carcasa', 3),
    ('Otros', 'Falla de señal o conectividad', 4),
    ('Otros', 'Otro servicio no listado', 5)
)
insert into public.tipos_reparacion (
  categoria_reparacion_id,
  nombre,
  orden_visual
)
select
  categoria.id,
  catalogo.nombre,
  catalogo.orden_visual
from catalogo
inner join public.categorias_reparacion as categoria
  on categoria.nombre = catalogo.categoria_nombre
order by
  categoria.orden_visual,
  catalogo.orden_visual;

commit;