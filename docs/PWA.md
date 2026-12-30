# Avaliação para PWA

Situação do SolarDesk para ser instalado no celular como aplicativo (Progressive Web App). **Nada disto está implementado**: é a avaliação pedida na fase 2.4.

## O que já ajuda

| Item | Situação |
| --- | --- |
| Endereço seguro (HTTPS) | Atendido pelo GitHub Pages |
| Navegação de aplicativo | Barra inferior, páginas sem rolagem horizontal e botão Voltar funcionando |
| Áreas seguras de iOS e Android | `viewport-fit=cover` e `env(safe-area-inset-*)` no cabeçalho, no conteúdo e na barra |
| Carregamento | Cada página é baixada sob demanda; os gráficos, só quando abertos |
| Publicação nova | O `index.html` recarrega sozinho se apontar para um arquivo que já não existe |

## O que falta

| Item | O que fazer | Cuidado |
| --- | --- | --- |
| Manifesto | `manifest.webmanifest` com nome, cores, `display: standalone`, `start_url`, `scope` e `id` | O caminho base muda no GitHub Pages (`/SolarDesk/`): gerar no build a partir de `VITE_BASE_PATH` |
| Ícones | PNG de 192 e 512 px, um `maskable` e `apple-touch-icon` de 180 px | Hoje só existe `favicon.svg` |
| Cor da barra do sistema | `theme-color` para os dois temas | Acompanhar também a escolha manual do tema |
| Service worker | Só para os arquivos da aplicação (HTML, JS, CSS) | Regras abaixo |
| Aviso de versão nova | Mensagem "Atualizar" quando houver outra publicação | Nunca recarregar com um formulário preenchido |

## Riscos a resolver antes

1. **Links de e-mail.** Confirmação e nova senha usam PKCE: o código só vale no navegador que fez o pedido. Se a pessoa pedir pelo aplicativo instalado e o e-mail abrir o navegador, o link pode falhar, sobretudo no iOS, em que os dois guardam sessões separadas. É preciso testar em aparelhos reais e, se for o caso, oferecer um código digitado no próprio aplicativo.
2. **Hospedagem.** O GitHub Pages responde 404 em endereços internos, embora a página abra. Isso atrapalha o service worker e a abertura de links pelo aplicativo. A hospedagem de produção, ainda em aberto no roadmap, deve entregar `index.html` com resposta 200.
3. **Aparelho compartilhado.** Ao sair, nada da empresa pode continuar guardado no aparelho.

## Regras para a implementação

- Não guardar dados financeiros, documentos fiscais, cadastros ou respostas do Supabase para uso sem conexão.
- Sem conexão, mostrar uma página que explica a situação, e nunca números antigos como se fossem atuais.
- O service worker ignora qualquer pedido que não seja um arquivo da própria aplicação.
- Câmera e recebimento de arquivos compartilhados só entram quando a leitura de imagens for aprovada no roadmap.

Ordem sugerida: hospedagem definitiva, manifesto e ícones, teste em Android e iOS, service worker.
