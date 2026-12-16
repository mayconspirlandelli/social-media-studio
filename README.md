# Social Media Studio
Editor de posts institucionais (INF/UFG) para redes sociais, baseado em templates, em HTML, CSS e JavaScript puros.

## Executar
Abra `index.html` em um navegador moderno. Requer internet para carregar o html2canvas e a fonte Montserrat (CDN).

## Funcionalidades
- Seletor de templates: **Notícia INF** (grade de 1 a 8 fotos) e **Curso / Evento INF** (foto em hexágono, QR code, horário, data, local).
- Formatos: Feed 4:5 (1080×1350), Feed 1:1 (1080×1080) e Stories 9:16 (1080×1920), com guias de área segura para Stories.
- Fotos com remoção e reordenação; etiqueta editável com sugestões.
- Enquadramento por foto (inclusive a do hexágono): arraste na prévia para mover, roda do mouse para zoom, ou use os sliders. O realce de seleção não aparece no PNG.
- Exportação PNG do formato atual ou de todos os formatos de uma vez (sempre 1080 px de largura).

## Estrutura
- `templates.js` — definição dos templates (campos + função `render`). **Para criar um template novo, adicione um objeto em `TEMPLATES`.**
- `app.js` — painel de campos, preview escalado, exportação.
- `styles.css` — interface do editor e estilos dos templates (em px reais de 1080).
- `assets/base/rodape-noticia.png` — arte do rodapé, recortada de `assets/templates/template.png`.
- `assets/logos/` — logos oficiais. `assets/templates/` — template-base de referência.
- `assets/assets.js` — **gerado**: logos e rodapé em base64. Necessário porque, abrindo via `file://`, imagens locais impedem a exportação.

Após trocar qualquer logo ou a arte do rodapé, rode: `node tools/build-assets.js`.

## Tipografia
O design usa **Canva Sans**, fonte proprietária que não acompanha o projeto. Coloque os arquivos em `assets/fonts/` (veja o README da pasta) ou instale-a no sistema. Sem ela, é usada Montserrat, que é mais larga: títulos longos podem quebrar em mais linhas (o tamanho se ajusta automaticamente).

## Limitações conhecidas
- As cores foram amostradas dos exemplos; validar com o manual de identidade visual.
- A decoração de hexágonos do template Curso é uma aproximação em SVG, não a arte original.
- Os ícones do template Curso são aproximações; substitua pelos oficiais se existirem.
- Stories (Notícia): rodapé com 1/3 da altura e fotos com 2/3, colado na borda (sem a margem de segurança inferior de 230 px). No template Curso o rodapé continua elevado 230 px.
