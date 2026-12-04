# Adonai Card Game

Adonai é um jogo de cartas colecionáveis de temática bíblica. Cada jogador leva um Campeão, um Templo e um Território para a mesa. Este repositório reúne o site do jogo, o catálogo das coleções **Desafio do Gigante (DDG)** e **Trono e Culpa (TEC)**, as ferramentas de montagem de decks e a arena de treino contra bot.

## Rodar o site localmente

Na raiz do repositório, inicie um servidor HTTP estático com Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abra [a página inicial](http://127.0.0.1:8000/) no navegador. O site usa HTML, CSS e JavaScript e carrega os dados por HTTP com `fetch`. Não há etapa de compilação para navegar. Para encerrar o servidor, pressione Ctrl+C.

## Navegar pelo projeto

| Área | O que você encontra |
| --- | --- |
| [Início](index.html) e [Como jogar](how-to-play/) | Apresentação do jogo e guia para a primeira partida. |
| [Cartas](cards/) | Catálogo com filtros, busca avançada, artes alternativas e abas de Virtudes/Desvirtudes e Fichas. |
| [Decks](decks/) e [Deckbuilder](deckbuilder/) | Listas, análises e editor de decks. A troca com o TCGArena usa TXT. A exportação acrescenta as 14 Virtudes/Desvirtudes e a importação as reconhece sem somá-las ao baralho. |
| [Reviews](gallery/) | Depoimentos de criadores e publicações de YouTube e Instagram. A rota é `/gallery/`. |
| [Manual](manual/) | Regras pesquisáveis e download da edição em PDF quando o arquivo gerado está publicado. |
| [Arena](play/) e [Lore](lore/) | Treino solo contra bot e conteúdo sobre o universo do jogo. |

## Onde editar

| Para alterar | Fonte |
| --- | --- |
| Nome, texto, atributos ou imagens de uma carta | [cards.json](data/game/cards.json). Os campos de coleção, tipo e subtipo apontam para IDs em [data/refs/](data/refs/). |
| Cartas de coleção e ilustrações | [assets/cards/](assets/cards/) guarda as cartas completas, como `ddg_001.webp` e `tec_001.webp`. [assets/imgs/](assets/imgs/) guarda as artes. Templos e Territórios usam arquivo vertical e orientação de exibição no site. |
| Fichas, Virtudes/Desvirtudes e artes alternativas | [card-extras.json](data/game/card-extras.json) relaciona cada imagem à coleção ou carta. Use nomes de arquivo sem espaços nem acentos para fichas e Virtudes. |
| Listas de decks e popularidade | Edite [decks.json](data/game/decks.json) e recalcule o uso das cartas. A nota do catálogo mede presença nos decks cadastrados. |
| Vídeos, posts e frases de criadores | Cadastre a publicação em [youtube.json](data/content/youtube.json) ou [instagram.json](data/content/instagram.json). Para destacar uma frase na home e em Reviews, vincule o depoimento à URL da publicação em [reviews.json](data/content/reviews.json). Consulte o [guia de depoimentos](data/content/REVIEWS.md) para avatar, data e prioridade. |
| Regras e exemplos do PDF | Edite as [regras completas](data/rules/comprehensive_rules.md) e os [exemplos de partida](scripts/rules-examples.mjs). Gere novamente o PDF após a revisão. |
| Estilos e comportamentos compartilhados | Consulte o [guia de design](shared/DESIGN.md) e os arquivos de [shared/](shared/). Cada página também tem seus arquivos locais. |

## Verificar e publicar

Com Python 3 e Node.js 18 ou superior na raiz, execute:

```sh
python3 scripts/validate_project.py
node --test scripts/*.test.mjs
```

Ao mudar os decks, confira a prévia das métricas com `node scripts/update-card-usage.mjs --dry-run`. Execute o mesmo comando sem `--dry-run` para atualizar as cartas.

Para publicar, sirva a raiz em uma hospedagem estática preservando os caminhos de páginas, dados e imagens. Para habilitar o download no Manual, gere e inclua `manual/regras-adonai.pdf` na publicação. As dependências do gerador e os comandos de manutenção estão no [guia dos scripts](scripts/README.md).
