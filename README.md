# docker-portal-academico

[![CI](https://github.com/Whiteherobot/docker-portal-academico/actions/workflows/ci.yml/badge.svg)](https://github.com/Whiteherobot/docker-portal-academico/actions/workflows/ci.yml)

Portal para compartir apuntes, exámenes y guías, desplegado como un sistema
distribuido con Docker Compose: un balanceador nginx delante de tres réplicas de
la API, PostgreSQL y un volumen compartido para los archivos. Práctica de
virtualización de Sistemas Distribuidos (diciembre de 2025), hecha en pareja.

![Portal con la lista de recursos y las réplicas que respondieron](docs/portal.png)

```
navegador ──> lb (nginx :8080) ──┬──> api (réplica 1) ──┐
              sirve la interfaz  ├──> api (réplica 2) ──┼──> db (PostgreSQL)
              y reparte /api     └──> api (réplica 3) ──┘
                                        └── volumen "archivos" compartido
```

- Subir un archivo (PDF, imagen, texto, ZIP, Word o PowerPoint, hasta 10 MB)
  con título, categoría y autor; buscar, filtrar, descargar y borrar.
- Cada respuesta de la API trae la cabecera `X-Replica`, y la página muestra
  cuántas respuestas dio cada réplica: se ve el round robin del balanceador.
- Los archivos quedan en un volumen que comparten las tres réplicas, así que
  cualquiera puede servir un archivo que subió otra. La tabla `registro` anota
  cada subida, descarga y borrado con la réplica que lo atendió.

## Levantar

```bash
docker compose up --build
```

Portal en http://localhost:8080 (con `PUERTO=8480 docker compose up --build`
si el 8080 está ocupado). Para ver el balanceo desde la terminal:

```bash
for i in 1 2 3 4 5 6; do curl -s -D - -o /dev/null localhost:8080/api/health | grep -i x-replica; done
```

## API

| Método | Ruta | |
|---|---|---|
| GET | `/api/categorias` | Categorías. |
| GET | `/api/recursos?q=&categoria=` | Recursos, los más nuevos primero. |
| POST | `/api/recursos` | `multipart/form-data` con `titulo`, `categoria_id`, `subido_por` y `archivo`. |
| GET | `/api/recursos/{id}/archivo` | Descarga con el nombre original. |
| DELETE | `/api/recursos/{id}` | Borra el recurso y su archivo. |
| GET | `/api/registro` | Últimas 50 acciones con la réplica que las atendió. |

## Pruebas

```bash
cd api && npm install && npm test   # la API con un repositorio en memoria
scripts/probar.sh                   # con el compose levantado: subida, 9 descargas por 3 réplicas, borrado
```

## De dónde sale

La práctica dejó la arquitectura armada pero vacía: la API devolvía dos
recursos escritos en el código, `multer` estaba instalado sin usarse, el script
de la base no se montaba, el balanceador apuntaba a una sola instancia de la API
y la interfaz era una página con un título. El README estaba en UTF-16 y GitHub
no lo mostraba. En 2026 se completó el portal sobre esa misma arquitectura, con
pruebas y CI. El repo se llamaba `PracticaVirtualizacion`.

## Autores

- Michael Lata ([@Whiteherobot](https://github.com/Whiteherobot))
- Jordy Romero ([@JordyRomeroa](https://github.com/JordyRomeroa))

Licencia MIT.

## Licencia

MIT. Ver [LICENSE](LICENSE).
