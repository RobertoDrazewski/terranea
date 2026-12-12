# Terranea Casa Rural

Web, reservas y panel de la finca.

## Probar en la computadora
Requiere Node 22.13 o superior.

    cp .env.example .env      (completar usuarios y contraseñas)
    npm run instalar
    npm run build
    npm start

Web: http://localhost:3000. Panel: http://localhost:3000/panel


## Coolify
- Tipo de despliegue: Dockerfile. Puerto 3000.
- Dominio: terraneacasarural.puma-code.com
- Almacenamiento persistente montado en `/datos` (base de datos). Sin esto se pierden las reservas en cada despliegue.
- Variables: las de `.env.example`.

## Panel
- Usuario del propietario (ADMIN_*): reservas, tarifas, presupuestos, mensajes y finca.
- Usuario de Puma Code (PUMA_*): además ve la capa de Maipú y los nodos de AgroTech.

## Nodo de la finca
    POST /api/nodo/lecturas
    X-Nodo-Clave: <NODO_CLAVE>
    {"vinedo_id": "Vinedo", "temp_aire": 24.5, "humedad_aire": 40}

`GET /api/nodo/riego` devuelve las órdenes de riego cargadas en el panel.
El panel guarda la orden; el nodo tiene que consultarla y accionar la válvula.

## Idiomas y Google
Español, inglés, portugués, francés, italiano, alemán, neerlandés, polaco, chino, japonés, coreano y ruso.
Cada uno tiene su dirección (`/`, `/en`, `/pt`, ... `/ru`) con su HTML ya armado, canonical, hreflang y `sitemap.xml`.
Los textos están en `frontend/src/i18n/`.

- `URL_PUBLICA` se usa al compilar: en Coolify, marcarla también como variable de compilación.
- Con `PAGOS_SIMULADOS=true` el servidor pide a Google que no indexe. Al publicar en serio, ponerlo en `false`.
- Después de publicar, dar de alta el dominio en Google Search Console y enviar `/sitemap.xml`.
- El comprobante PDF sale en el idioma del huésped en los de alfabeto latino occidental; en polaco, chino, japonés, coreano y ruso sale en inglés.

## Créditos de datos
Imágenes satelitales de Esri. Pronóstico de MET Norway.
