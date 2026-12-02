-- Dimensiones intrínsecas de las fotos de galería.
-- Permiten reservar el espacio de cada imagen (width/height) y evitar CLS en el
-- masonry público. Las filas existentes quedan en null y se rellenan al volver a subir.
alter table public.gallery_items
  add column ancho integer check (ancho is null or ancho > 0),
  add column alto integer check (alto is null or alto > 0);
