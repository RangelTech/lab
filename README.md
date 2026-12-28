# Lab

Telas vivas dos projetos da Rangel Tech, usadas nas gravações. Site estático (nginx), sem backend e sem segredo.

- `site/` páginas; cada projeto numa pasta (`/nota/`, `/carga/`...)
- `site/assets/` base visual, utilidades e bibliotecas (three.js, model-viewer, Geist, qrcode-generator)
- Release: workflow **Release** (`version`), publica imagem e manifesto. Deploy só pela `vps_rt_infra` (`service=lab`).

Licenças de terceiros: three.js (MIT), model-viewer (Apache-2.0), Geist (OFL-1.1), qrcode-generator (MIT).
