/* ==========================================================
   JORNAL OZZY — GERENCIAMENTO DE NOTÍCIAS

   Responsabilidades:
   - Coletar informações do formulário.
   - Validar os campos obrigatórios.
   - Salvar notícias no Supabase.
   - Informar o resultado da publicação.

   Upload de imagens será implementado separadamente.
========================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";


/* ==========================================================
   1. CONFIGURAÇÃO DO SUPABASE

   Estabelece a conexão com o banco de dados utilizando
   exclusivamente a chave pública do projeto.
========================================================== */

const SUPABASE_URL = "https://djcbfumizeojyiifecik.supabase.co";

const SUPABASE_KEY = "sb_publishable_Z-NFJxfxXl53L0DbejvmOQ_1q-_ZVc_";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const formulario = document.getElementById("form-noticia");
const botaoPublicar = document.getElementById("noticia-publicar");


/* ==========================================================
   2. LEITURA DOS CAMPOS

   Executada quando o editor solicita uma publicação.

   Responsabilidade:
   - Reunir as informações do formulário.
   - Converter os campos para a estrutura do banco.
========================================================== */

function coletarDadosNoticia() {
    const valor = (id) =>
        document.getElementById(id)?.value.trim() || "";

    return {
        titulo: valor("noticia-titulo"),
        subtitulo: valor("noticia-subtitulo") || null,
        categoria: valor("noticia-categoria"),
        autor: valor("noticia-autor") || null,
        data_publicacao: valor("noticia-data"),
        hora_publicacao: valor("noticia-hora"),
        imagem_url: null,
        imagem_legenda: valor("noticia-legenda") || null,
        conteudo: valor("noticia-conteudo"),
        citacao: valor("noticia-citacao") || null,
        citacao_autor: valor("noticia-citacao-autor") || null,
        origem: valor("noticia-origem") || null,
        setor: valor("noticia-setor") || null,
        destaque: document.getElementById("noticia-destaque")?.checked || false
    };
}


/* ==========================================================
   3. VALIDAÇÃO DA NOTÍCIA

   Executada antes do envio ao Supabase.

   Responsabilidade:
   - Impedir publicações sem informações obrigatórias.

   Retorno:
   - true: notícia válida.
   - false: existem campos obrigatórios vazios.
========================================================== */

function validarNoticia(noticia) {
    if (
        !noticia.titulo ||
        !noticia.categoria ||
        !noticia.data_publicacao ||
        !noticia.hora_publicacao ||
        !noticia.conteudo
    ) {
        alert("Preencha os campos obrigatórios da notícia.");
        return false;
    }

    return true;
}

/* ==========================================================
   ENVIAR IMAGEM DA NOTÍCIA

   Responsabilidades:
   - Identificar a imagem selecionada.
   - Permitir JPG, PNG, WEBP e GIF animado.
   - Validar o tamanho máximo do arquivo.
   - Gerar um nome único para cada imagem.
   - Enviar o arquivo ao Supabase Storage.
   - Retornar o endereço público da imagem.
========================================================== */

async function enviarImagemNoticia() {

    const campoImagem = document.getElementById(
        "noticia-imagem"
    );

    const arquivo = campoImagem?.files?.[0];

    // Permite publicar notícias sem imagem
    if (!arquivo) {
        return null;
    }

    // Formatos permitidos
    const extensoes = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif"
    };

    // Validação do formato
    if (!extensoes[arquivo.type]) {
        throw new Error(
            "Utilize uma imagem JPG, PNG, WEBP ou GIF."
        );
    }

      // Limite de 10 MB
         const tamanhoMaximo = 10 * 1024 * 1024;

         if (arquivo.size > tamanhoMaximo) {
             throw new Error(
              "A imagem deve ter no máximo 10 MB."
          );
   }

    // Gera um nome único para o arquivo
    const nomeArquivo =
        `${crypto.randomUUID()}.${extensoes[arquivo.type]}`;

    // Envia a imagem original ao Supabase
    const { error } = await supabase.storage
        .from("imagens-noticias")
        .upload(nomeArquivo, arquivo, {
            contentType: arquivo.type,
            upsert: false
        });

    if (error) {
        throw error;
    }

    // Obtém o endereço público da imagem
    const { data } = supabase.storage
        .from("imagens-noticias")
        .getPublicUrl(nomeArquivo);

    return data.publicUrl;
}

/* ==========================================================
   PUBLICAR OU ATUALIZAR NOTÍCIA

   Executada quando o editor envia o formulário.

   Responsabilidades:
   - Validar os dados e a sessão editorial.
   - Criar uma notícia quando não houver edição ativa.
   - Atualizar a notícia selecionada quando estiver editando.
   - Preservar a imagem existente se nenhuma nova for enviada.
   - Atualizar a listagem após salvar.
========================================================== */

async function publicarNoticia(evento) {
    evento.preventDefault();

    const noticia = coletarDadosNoticia();
    const editando = noticiaEmEdicao !== null;

    if (!validarNoticia(noticia)) {
        return;
    }

    botaoPublicar.disabled = true;
    botaoPublicar.textContent = editando
        ? "SALVANDO ALTERAÇÕES..."
        : "PUBLICANDO...";

    try {
        const { data: usuario, error: erroUsuario } =
            await supabase.auth.getUser();

        if (erroUsuario || !usuario.user) {
            throw new Error("Sessão editorial inválida.");
        }

        /* ================================================
           UPLOAD DE IMAGEM

           Só envia um novo arquivo quando selecionado.
           Na edição, mantém a imagem anterior caso
           o editor não escolha outra.
        ================================================= */

        const campoImagem = document.getElementById("noticia-imagem");
        const possuiNovaImagem = campoImagem?.files?.length > 0;

        if (possuiNovaImagem) {
            botaoPublicar.textContent = "ENVIANDO IMAGEM...";
            noticia.imagem_url = await enviarImagemNoticia();
        } else if (editando) {
            delete noticia.imagem_url;
        }

        /* ================================================
           EDIÇÃO DE NOTÍCIA EXISTENTE
        ================================================= */

        if (editando) {
            const { data: atualizadas, error } = await supabase
                .from("noticias")
                .update(noticia)
                .eq("id", noticiaEmEdicao)
                .is("excluido_em", null)
                .select("id");

            if (error) {
                throw error;
            }

            if (!atualizadas?.length) {
                throw new Error("A notícia não foi atualizada.");
            }

            alert("Notícia atualizada com sucesso!");

        } else {

            /* ================================================
               PUBLICAÇÃO DE NOVA NOTÍCIA
            ================================================= */

            const { error } = await supabase
                .from("noticias")
                .insert({
                    ...noticia,
                    criado_por: usuario.user.id
                });

            if (error) {
                throw error;
            }

            alert("Notícia publicada com sucesso!");
        }

        /* ================================================
           RESTAURAR FORMULÁRIO APÓS SALVAR
        ================================================= */

        formulario.reset();
        noticiaEmEdicao = null;

        botaoPublicar.textContent = "PUBLICAR";

        await carregarNoticias();

    } catch (erro) {
        console.error("[OZZY] Erro ao salvar notícia:", erro);

        alert(
            "Não foi possível salvar a notícia: " +
            erro.message
        );

    } finally {
        botaoPublicar.disabled = false;

        botaoPublicar.textContent =
            noticiaEmEdicao !== null
                ? "SALVAR ALTERAÇÕES"
                : "PUBLICAR";
    }
}

/* ==========================================================
   5. INICIALIZAÇÃO DO FORMULÁRIO

   Registra a função de publicação no formulário HTML.

   Responsabilidade:
   - Executar publicarNoticia quando o editor
     clicar no botão PUBLICAR.
========================================================== */

formulario?.addEventListener("submit", publicarNoticia);


/* ==========================================================
   CONTROLE DA NOTÍCIA EM EDIÇÃO

   Armazena o ID da notícia selecionada.
   null significa que o formulário está no modo de criação.
========================================================== */

let noticiaEmEdicao = null;


/* ==========================================================
   INICIAR EDIÇÃO DE NOTÍCIA

   Executada ao clicar no botão EDITAR.

   Responsabilidades:
   - Buscar a notícia selecionada no Supabase.
   - Preencher os campos do formulário.
   - Identificar a notícia que será atualizada.
   - Alterar o texto do botão para SALVAR ALTERAÇÕES.

   Esta função não modifica o banco de dados.
========================================================== */

async function iniciarEdicaoNoticia(id) {
    try {
        const { data: noticia, error } = await supabase
            .from("noticias")
            .select("*")
            .eq("id", id)
            .is("excluido_em", null)
            .single();

        if (error) {
            throw error;
        }

        const campos = {
            "noticia-titulo": noticia.titulo,
            "noticia-subtitulo": noticia.subtitulo,
            "noticia-categoria": noticia.categoria,
            "noticia-autor": noticia.autor,
            "noticia-data": noticia.data_publicacao,
            "noticia-hora": noticia.hora_publicacao?.slice(0, 5),
            "noticia-legenda": noticia.imagem_legenda,
            "noticia-conteudo": noticia.conteudo,
            "noticia-citacao": noticia.citacao,
            "noticia-citacao-autor": noticia.citacao_autor,
            "noticia-origem": noticia.origem,
            "noticia-setor": noticia.setor
        };

        Object.entries(campos).forEach(([idCampo, valor]) => {
            const campo = document.getElementById(idCampo);

            if (campo) {
                campo.value = valor ?? "";
            }
        });

        document.getElementById("noticia-destaque").checked =
            noticia.destaque === true;

            // Limpa arquivos selecionados anteriormente
            campoImagemNoticia.value = "";

            // Armazena a imagem original da notícia
            imagemAtualNoticia = noticia.imagem_url || null;

            // Exibe a imagem cadastrada no Supabase
            atualizarPreviaNoticia();

        noticiaEmEdicao = noticia.id;

       // Altera o botão de limpeza para cancelar edição
         botaoLimparNoticia.textContent = "CANCELAR EDIÇÃO";

        botaoPublicar.textContent = "SALVAR ALTERAÇÕES";

        formulario.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (erro) {
        console.error("[OZZY] Erro ao carregar notícia:", erro);

        alert("Não foi possível carregar a notícia para edição.");
    }
}

/* ==========================================================
   6. CRIAÇÃO DOS CARTÕES DE NOTÍCIAS

   Executada para cada notícia retornada pelo Supabase.

   Responsabilidades:
   - Criar os elementos visuais da publicação.
   - Exibir título, autor, categoria e data.
   - Preparar os botões de edição e exclusão.

   Os botões serão ativados em etapas posteriores.
========================================================== */

function criarCartaoNoticia(noticia) {
    const artigo = document.createElement("article");
    artigo.className = "dev-publicacao-item";

    const id = document.createElement("span");
    id.className = "dev-id";
    id.textContent = String(noticia.id).slice(0, 8);

    const informacoes = document.createElement("div");

    const titulo = document.createElement("strong");
    titulo.textContent = noticia.titulo || "SEM TÍTULO";

    const autor = document.createElement("small");
    autor.textContent = noticia.autor || "REDAÇÃO JORNAL OZZY";

    informacoes.append(titulo, autor);

    const categoria = document.createElement("span");
    categoria.className = "dev-tag";
    categoria.textContent = noticia.categoria || "GERAL";

    const data = document.createElement("span");

    if (noticia.data_publicacao) {
        const [ano, mes, dia] = noticia.data_publicacao.split("-");
        data.textContent = `${dia}/${mes}/${ano}`;
    } else {
        data.textContent = "SEM DATA";
    }

    const acoes = document.createElement("div");
    acoes.className = "dev-item-acoes";

    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "botao-retro";
    editar.textContent = "EDITAR";
    editar.addEventListener("click", () => {
    iniciarEdicaoNoticia(noticia.id);
});

const excluir = document.createElement("button");

excluir.type = "button";
excluir.className = "botao-retro";
excluir.textContent = "EXCLUIR";

excluir.addEventListener("click", () => {
    excluirNoticia(noticia.id);
});

    acoes.append(editar, excluir);

    artigo.append(id, informacoes, categoria, data, acoes);

    return artigo;
}


/* ==========================================================
   EXCLUSÃO LÓGICA DE NOTÍCIAS

   Executada quando o editor clica em EXCLUIR.

   Responsabilidades:
   - Solicitar confirmação antes da exclusão.
   - Validar a sessão do editor.
   - Registrar a data e o usuário responsável.
   - Preservar a notícia e sua imagem no Supabase.
   - Atualizar a listagem após a exclusão.

   Nenhum registro será apagado definitivamente.
========================================================== */

async function excluirNoticia(id) {

    const confirmacao = window.confirm(
        "Deseja realmente excluir esta notícia?\n\n" +
        "A publicação será removida da listagem, " +
        "mas poderá ser recuperada pelo administrador."
    );

    if (!confirmacao) {
        return;
    }

    try {
        const { data: usuario, error: erroUsuario } =
            await supabase.auth.getUser();

        if (erroUsuario || !usuario.user) {
            throw new Error("Sessão editorial inválida.");
        }

        const { data: atualizadas, error } = await supabase
            .from("noticias")
            .update({
                excluido_em: new Date().toISOString(),
                excluido_por: usuario.user.id
            })
            .eq("id", id)
            .is("excluido_em", null)
            .select("id");

        if (error) {
            throw error;
        }

        if (!atualizadas?.length) {
            throw new Error(
                "A notícia não foi excluída. Verifique suas permissões."
            );
        }

        // Se a notícia excluída estiver aberta para edição,
        // impedimos que o formulário continue editando esse registro.
        if (noticiaEmEdicao === id) {
            formulario.reset();
            noticiaEmEdicao = null;
            botaoPublicar.textContent = "PUBLICAR";
        }

        await carregarNoticias();

        alert(
            "Notícia excluída com sucesso!\n\n" +
            "O registro foi preservado para recuperação."
        );

    } catch (erro) {
        console.error("[OZZY] Erro ao excluir notícia:", erro);

        alert(
            "Não foi possível excluir a notícia: " +
            erro.message
        );
    }
}

/* ==========================================================
   7. CARREGAMENTO DAS NOTÍCIAS

   Executada ao abrir a página editorial.

   Responsabilidades:
   - Consultar as notícias não excluídas.
   - Ordenar as publicações mais recentes primeiro.
   - Atualizar a contagem de registros.
   - Exibir os cartões na listagem.
========================================================== */

async function carregarNoticias() {
    const lista = document.getElementById("noticias-lista");
    const contador = document.getElementById("noticias-total");

    if (!lista || !contador) {
        return;
    }

    lista.textContent = "CARREGANDO PUBLICAÇÕES...";

    try {
        const { data: noticias, error } = await supabase
            .from("noticias")
            .select("id, titulo, autor, categoria, data_publicacao")
            .is("excluido_em", null)
            .order("criado_em", { ascending: false });

        if (error) {
            throw error;
        }

        lista.replaceChildren();

        contador.textContent =
            `${String(noticias.length).padStart(3, "0")} REGISTROS`;

        if (noticias.length === 0) {
            lista.textContent = "NENHUMA PUBLICAÇÃO ENCONTRADA.";
            return;
        }

        const fragmento = document.createDocumentFragment();

        noticias.forEach((noticia) => {
            fragmento.appendChild(criarCartaoNoticia(noticia));
        });

        lista.appendChild(fragmento);

    } catch (erro) {
        console.error("[OZZY] Erro ao carregar notícias:", erro);
        lista.textContent = "ERRO AO CARREGAR PUBLICAÇÕES.";
    }
}


/* ==========================================================
   8. INICIALIZAÇÃO DA LISTAGEM

   Executada ao carregar o módulo JavaScript.

   Responsabilidade:
   - Buscar automaticamente as notícias cadastradas.
========================================================== */

carregarNoticias();

/* ==========================================================
   PRÉ-VISUALIZAÇÃO AUTOMÁTICA DA NOTÍCIA

   Responsabilidades:
   - Exibir a imagem selecionada antes da publicação.
   - Permitir GIFs animados.
   - Validar formatos e tamanho máximo de 10 MB.
   - Preservar a imagem existente durante a edição.
   - Liberar recursos temporários do navegador.
========================================================== */

const campoImagemNoticia =
    document.getElementById("noticia-imagem");

const previaNoticia =
    document.getElementById("preview-noticia-imagem");

let imagemAtualNoticia = null;
let urlTemporariaNoticia = null;


function atualizarPreviaNoticia() {

    // Libera a imagem temporária anterior
    if (urlTemporariaNoticia) {

        URL.revokeObjectURL(urlTemporariaNoticia);
        urlTemporariaNoticia = null;

    }

    const arquivo = campoImagemNoticia.files[0];

    if (arquivo) {

        // Formatos permitidos
        const tipos = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif"
        ];

        // Validação do arquivo
        if (
            !tipos.includes(arquivo.type) ||
            arquivo.size > 10 * 1024 * 1024
        ) {

            campoImagemNoticia.value = "";

            window.alert(
                "Selecione um JPG, PNG, WEBP ou GIF de até 10 MB."
            );

        } else {

            urlTemporariaNoticia =
                URL.createObjectURL(arquivo);

        }
    }

    // Utiliza a nova imagem ou a imagem já cadastrada
    const origem =
        urlTemporariaNoticia || imagemAtualNoticia;

    if (!origem) {

        previaNoticia.textContent = "SEM IMAGEM";

        return;
    }

    // Cria a visualização da imagem
    const img = new Image();

    img.alt = "Prévia da imagem da notícia";

    img.style.cssText = `
        display: block;
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
    `;

    // Trata falhas no carregamento da imagem
    img.onerror = () => {

        if (!previaNoticia.contains(img)) {
            return;
        }

        if (urlTemporariaNoticia) {

            campoImagemNoticia.value = "";

            atualizarPreviaNoticia();

            window.alert(
                "Não foi possível abrir o arquivo selecionado."
            );

        } else {

            previaNoticia.textContent =
                "IMAGEM INDISPONÍVEL";

        }
    };

    previaNoticia.replaceChildren(img);

    img.src = origem;
}


/* ==========================================================
   INICIALIZAR PRÉ-VISUALIZAÇÃO

   Atualiza a imagem automaticamente quando o editor
   seleciona um novo arquivo.
========================================================== */

campoImagemNoticia.addEventListener(
    "change",
    atualizarPreviaNoticia
);


/* ==========================================================
   RESTAURAR ESTADO ORIGINAL DO EDITOR

   Responsabilidades:
   - Encerrar o modo de edição.
   - Limpar a imagem armazenada temporariamente.
   - Restaurar os textos dos botões.
   - Reiniciar a pré-visualização da imagem.
========================================================== */

formulario.addEventListener("reset", () => {

    // Encerra o modo de edição
    noticiaEmEdicao = null;

    // Limpa a referência da imagem
    imagemAtualNoticia = null;

    // Restaura os botões originais
    botaoLimparNoticia.textContent = "LIMPAR";

    botaoPublicar.textContent = "PUBLICAR";

    // Atualiza a pré-visualização
    queueMicrotask(atualizarPreviaNoticia);

});

/* ==========================================================
   LIMPAR FORMULÁRIO E CANCELAR EDIÇÃO

   Responsabilidades:
   - Limpar os campos da notícia.
   - Cancelar uma edição em andamento.
   - Solicitar confirmação antes de descartar informações.
   - Preservar os registros existentes no Supabase.
   - Impedir a limpeza durante uma publicação.
========================================================== */

const botaoLimparNoticia =
    document.getElementById("noticia-limpar");


function limparFormularioNoticia() {

    // Impede alterações durante o envio
    if (botaoPublicar.disabled) {
        return;
    }

    // Identifica se existe uma edição em andamento
    const mensagem = noticiaEmEdicao !== null
        ? "Cancelar a edição e descartar as alterações não salvas?"
        : "Limpar todos os campos desta nova notícia?";

    // Solicita confirmação ao editor
    if (window.confirm(mensagem)) {

        formulario.reset();

        // Retorna o cursor ao título
        document.getElementById(
            "noticia-titulo"
        ).focus();

    }
}


/* ==========================================================
   INICIALIZAR BOTÃO DE LIMPEZA

   Conecta o botão LIMPAR e CANCELAR EDIÇÃO
   à função de limpeza do formulário.
========================================================== */

botaoLimparNoticia.addEventListener(
    "click",
    limparFormularioNoticia
);

/* ==========================================================
   PRÉ-VISUALIZAÇÃO COMPLETA DA NOTÍCIA

   Responsabilidades:
   - Coletar os dados atuais do formulário.
   - Exibir a matéria em uma janela editorial.
   - Permitir a visualização de textos incompletos.
   - Exibir imagens locais ou cadastradas.
   - Preservar GIFs animados.
   - Manter o formulário intacto.
   - Evitar alterações no Supabase.
========================================================== */

function abrirPreviaNoticia() {

    const n = coletarDadosNoticia();

    // Cria a janela de visualização
    const janela = document.createElement("dialog");

    janela.className = "dev-janela";

    janela.setAttribute(
        "aria-labelledby",
        "titulo-previa-noticia"
    );

    janela.style.cssText = `
        width: min(760px, 92vw);
        margin: auto;
        padding: 0;
        max-height: 88vh;
        overflow: auto;
        overflow-wrap: anywhere;
        color: #49382e;
    `;

    // Estrutura visual da publicação
    janela.innerHTML = `

        <div class="dev-barra" style="
            position: sticky;
            top: 0;
            z-index: 1;
        ">

            <span>
                PRÉVIA // NOTÍCIA
            </span>

            <form method="dialog">

                <button class="botao-retro" autofocus>
                    FECHAR
                </button>

            </form>

        </div>

        <article class="dev-conteudo">

            <strong></strong>

            <h2
                id="titulo-previa-noticia"
                style="margin:10px 0">
            </h2>

            <p class="subtitulo" style="
                font-size:18px;
                margin-bottom:8px;">
            </p>

            <small></small>

            <figure style="
                margin:16px 0;
                text-align:center;">

                <img style="
                    max-width:100%;
                    height:auto;">

                <figcaption style="
                    font-style:italic;">
                </figcaption>

            </figure>

            <div class="texto" style="
                white-space:pre-wrap;
                line-height:1.6;
                margin-top:16px;">
            </div>

            <blockquote style="
                margin:18px 0;
                padding:12px;
                border-left:4px solid #98976b;">

                <p style="white-space:pre-wrap;"></p>

                <cite></cite>

            </blockquote>

            <div class="local" style="
                margin-top:14px;
                font-size:13px;">
            </div>

        </article>
    `;


    /* ========================================
       PREENCHER CAMPOS DA PRÉVIA

       Insere os textos da publicação e oculta
       automaticamente os campos vazios.
    ======================================== */

    function preencher(seletor, valor) {

        const elemento = janela.querySelector(seletor);

        elemento.textContent = valor || "";

        elemento.hidden = !valor;

    }


    // Identifica a categoria selecionada
    const categoria = document.getElementById(
        "noticia-categoria"
    );

    const nome = n.categoria
        ? categoria.selectedOptions[0].text.trim()
        : "GERAL";


    // Formata a data para o padrão brasileiro
    const data = n.data_publicacao
        .split("-")
        .reverse()
        .join("/");


    // Categoria e destaque
    preencher(
        "strong",
        nome + (n.destaque ? " • DESTAQUE" : "")
    );


    // Título e subtítulo
    preencher(
        "h2",
        n.titulo || "SEM TÍTULO"
    );

    preencher(
        ".subtitulo",
        n.subtitulo
    );


    // Autoria, data e horário
    preencher("small", [

        n.autor && "Por " + n.autor,

        data,

        n.hora_publicacao

    ].filter(Boolean).join(" • "));


    // ========================================
    // IMAGEM E LEGENDA
    // ========================================

    const origem =
        urlTemporariaNoticia || imagemAtualNoticia;

    const figura = janela.querySelector("figure");

    if (origem) {

        const img = janela.querySelector("img");

        img.alt =
            n.imagem_legenda ||
            n.titulo ||
            "Imagem da notícia";

        img.onerror = () => {

            figura.textContent =
                "IMAGEM INDISPONÍVEL";

        };

        img.src = origem;

        preencher(
            "figcaption",
            n.imagem_legenda
        );

    } else {

        figura.remove();

    }


    // ========================================
    // CONTEÚDO DA MATÉRIA
    // ========================================

    preencher(
        ".texto",
        n.conteudo || "Matéria em elaboração."
    );


    // ========================================
    // CITAÇÃO E AUTORIA
    // ========================================

    if (n.citacao) {

        preencher(
            "blockquote p",
            "“" + n.citacao + "”"
        );

        preencher(
            "cite",
            n.citacao_autor &&
            "— " + n.citacao_autor
        );

    } else {

        janela.querySelector("blockquote").remove();

    }


    // ========================================
    // INFORMAÇÕES ADICIONAIS
    // ========================================

    preencher(".local", [

        n.origem && "Origem: " + n.origem,

        n.setor && "Setor: " + n.setor

    ].filter(Boolean).join(" • "));


    // Remove somente a janela ao fechar
    janela.addEventListener("close", () => {

        janela.remove();

    }, { once: true });


    // Abre a pré-visualização
    document.body.appendChild(janela);

    janela.showModal();

}


/* ==========================================================
   INICIALIZAR PRÉ-VISUALIZAÇÃO DA NOTÍCIA

   Conecta o botão PRÉ-VISUALIZAR à função
   responsável pela apresentação da matéria.
========================================================== */

document.getElementById(
    "noticia-preview"
).addEventListener(
    "click",
    abrirPreviaNoticia
);

/* ==========================================================
   ACESSO DIRETO PELO PAINEL EDITORIAL

   Abre automaticamente o quadrinho selecionado
   na área de atividade recente.
========================================================== */

import { abrirPeloPainel } from "./proteger-editor.js";

abrirPeloPainel(iniciarEdicaoQuadrinho);
