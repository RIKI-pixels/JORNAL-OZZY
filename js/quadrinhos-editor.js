
/* ==========================================================
   JORNAL OZZY — GERENCIAMENTO DE QUADRINHOS

   Responsabilidades:
   - Ler os dados do formulário editorial.
   - Validar os campos obrigatórios.
   - Preparar o cadastro de quadrinhos no Supabase.
   - Gerenciar imagens e publicações nas próximas etapas.
========================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";


/* ==========================================================
   1. CONFIGURAÇÃO DO SUPABASE

   Estabelece a conexão com o projeto Jornal Ozzy
   utilizando a chave pública.
========================================================== */

const SUPABASE_URL =
    "https://djcbfumizeojyiifecik.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_Z-NFJxfxXl53L0DbejvmOQ_1q-_ZVc_";

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const formulario =
    document.getElementById("form-quadrinho");

const botaoPublicar =
    document.getElementById("quadrinho-publicar");

/* ==========================================================
   CONTROLE DE EDIÇÃO

   Armazena temporariamente a identificação do quadrinho
   em edição e o endereço da imagem atual.
========================================================== */

let quadrinhoEmEdicao = null;
let imagemAtualQuadrinho = null;


/* ==========================================================
   2. COLETAR DADOS DO QUADRINHO

   Executada durante a preparação da publicação.

   Responsabilidades:
   - Ler os campos do formulário.
   - Converter os valores para o formato do banco.
   - Identificar a seleção de destaque.
========================================================== */

function coletarDadosQuadrinho() {

    const valor = (id) =>
        document.getElementById(id)?.value.trim() || "";

    return {
        titulo: valor("quadrinho-titulo"),
        data_publicacao: valor("quadrinho-data"),
        edicao: valor("quadrinho-edicao") || null,
        imagem_url: null,
        descricao: valor("quadrinho-descricao") || null,
        destaque:
            document.getElementById("quadrinho-destaque")
                ?.checked || false
    };
}


/* ==========================================================
   3. VALIDAR QUADRINHO

   Executada antes do envio ao Supabase.

   Responsabilidades:
   - Exigir título e data de publicação.
   - Verificar se uma imagem foi selecionada.
   - Informar campos obrigatórios ausentes.
========================================================== */

function validarQuadrinho(quadrinho) {

    if (!quadrinho.titulo) {
        throw new Error("Informe o título do quadrinho.");
    }

    if (!quadrinho.data_publicacao) {
        throw new Error("Informe a data de publicação.");
    }

    const arquivo =
        document.getElementById("quadrinho-imagem")
            ?.files?.[0];

      // Exige uma imagem em novas publicações.
      // Durante a edição, permite manter a imagem existente.

      if (!arquivo && !imagemAtualQuadrinho) {
          throw new Error("Selecione a imagem do quadrinho.");
      }
    return true;
}

/* ==========================================================
   4. ENVIAR IMAGEM DO QUADRINHO

   Executada durante a publicação de um quadrinho.

   Responsabilidades:
   - Identificar a imagem selecionada.
   - Validar o formato e o tamanho do arquivo.
   - Gerar um nome único para evitar substituições.
   - Enviar a imagem ao Supabase Storage.
   - Retornar a URL pública da imagem.
========================================================== */

async function enviarImagemQuadrinho() {

    const campoImagem =
        document.getElementById("quadrinho-imagem");

    const arquivo = campoImagem?.files?.[0];

    if (!arquivo) {
        throw new Error("Selecione uma imagem para o quadrinho.");
    }

    const extensoes = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif"
    };

    if (!extensoes[arquivo.type]) {
        throw new Error(
            "Utilize uma imagem JPG, PNG, WEBP ou GIF."
        );
    }

    const tamanhoMaximo = 10 * 1024 * 1024;

    if (arquivo.size > tamanhoMaximo) {
        throw new Error(
            "A imagem deve ter no máximo 10 MB."
        );
    }

    const nomeArquivo =
        `${crypto.randomUUID()}.${extensoes[arquivo.type]}`;

    const { error } = await supabase.storage
        .from("imagens-quadrinhos")
        .upload(nomeArquivo, arquivo, {
            contentType: arquivo.type,
            upsert: false
        });

    if (error) {
        throw error;
    }

    const { data } = supabase.storage
        .from("imagens-quadrinhos")
        .getPublicUrl(nomeArquivo);

    return data.publicUrl;
}


/* ==========================================================
   5. PUBLICAR OU ATUALIZAR QUADRINHO

   Responsabilidades:
   - Validar os dados do formulário.
   - Confirmar a sessão do editor.
   - Identificar se é cadastro ou edição.
   - Preservar a imagem anterior quando necessário.
   - Evitar publicações duplicadas.
   - Atualizar a listagem automaticamente.
========================================================== */

async function publicarQuadrinho(evento) {

    evento.preventDefault();

    if (botaoPublicar.disabled) {
        return;
    }

    const idEdicao = quadrinhoEmEdicao;
    const editando = idEdicao !== null;

    try {

        const quadrinho = coletarDadosQuadrinho();

        validarQuadrinho(quadrinho);

        // Bloqueia o formulário durante o envio
        botaoPublicar.disabled = true;
        formulario.inert = true;

        botaoPublicar.textContent = editando
            ? "SALVANDO..."
            : "PUBLICANDO...";

        // Verifica a sessão do editor
        const {
            data: usuario,
            error: erroUsuario
        } = await supabase.auth.getUser();

        if (erroUsuario || !usuario?.user) {
            throw new Error(
                "Sua sessão expirou. Faça login novamente."
            );
        }

        // Verifica se existe uma nova imagem
        const arquivo = document.getElementById(
            "quadrinho-imagem"
        ).files[0];

        if (arquivo) {

            quadrinho.imagem_url =
                await enviarImagemQuadrinho();

        } else {

            // Mantém a imagem existente no banco
            delete quadrinho.imagem_url;

        }

        // ========================================
        // ATUALIZAR QUADRINHO EXISTENTE
        // ========================================

        if (editando) {

            const {
                data: atualizadas,
                error
            } = await supabase
                .from("quadrinhos")
                .update({
                    ...quadrinho,
                    atualizado_por: usuario.user.id
                })
                .eq("id", idEdicao)
                .is("excluido_em", null)
                .select("id");

            if (error) {
                throw error;
            }

            if (!atualizadas?.length) {
                throw new Error(
                    "Quadrinho indisponível ou sem permissão."
                );
            }

            window.alert(
                "Quadrinho atualizado com sucesso!"
            );

        } else {

            // ========================================
            // CADASTRAR NOVO QUADRINHO
            // ========================================

            const { error } = await supabase
                .from("quadrinhos")
                .insert({
                    ...quadrinho,
                    criado_por: usuario.user.id,
                    atualizado_por: usuario.user.id
                });

            if (error) {
                throw error;
            }

            window.alert(
                "Quadrinho publicado com sucesso!"
            );

        }

        // Limpa os dados de edição
        quadrinhoEmEdicao = null;
        imagemAtualQuadrinho = null;

        // Limpa o formulário
        formulario.reset();

        // Restaura a área de imagem
        const preview = document.getElementById(
            "preview-quadrinho-imagem"
        );

        preview.replaceChildren();

        const aviso = document.createElement("span");
        aviso.textContent = "SEM IMAGEM";

        preview.appendChild(aviso);

        // Restaura o botão de limpeza
        document.getElementById(
            "quadrinho-limpar"
        ).textContent = "LIMPAR";

        // Atualiza a listagem
        await carregarQuadrinhos();

    } catch (erro) {

        console.error(
            "[OZZY] Erro ao salvar quadrinho:",
            erro
        );

        window.alert(
            "Não foi possível salvar o quadrinho: " +
            erro.message
        );

    } finally {

        // Libera novamente o formulário
        formulario.inert = false;
        botaoPublicar.disabled = false;

        botaoPublicar.textContent = quadrinhoEmEdicao
            ? "SALVAR ALTERAÇÕES"
            : "PUBLICAR";

    }
}

/* ==========================================================
   6. INICIALIZAR PUBLICAÇÃO

   Executada quando o módulo é carregado.

   Responsabilidade:
   - Conectar o formulário à função de publicação.
========================================================== */

formulario?.addEventListener(
    "submit",
    publicarQuadrinho
);

/* ==========================================================
   7. CRIAR CARTÃO DE QUADRINHO

   Responsabilidades:
   - Criar a estrutura visual de cada quadrinho.
   - Exibir identificação, título, edição e data.
   - Manter o padrão visual das notícias.
   - Preparar os botões de edição e exclusão.
========================================================== */

function criarCartaoQuadrinho(quadrinho) {

    const artigo = document.createElement("article");
    artigo.className = "dev-publicacao-item";

    // Identificação da publicação
    const id = document.createElement("span");
    id.className = "dev-id";
    id.textContent = String(quadrinho.id).slice(0, 8);

    // Informações principais
    const informacoes = document.createElement("div");

    const titulo = document.createElement("strong");
    titulo.textContent = quadrinho.titulo || "SEM TÍTULO";

    const edicao = document.createElement("small");

    edicao.textContent = quadrinho.edicao
        ? `EDIÇÃO ${quadrinho.edicao}`
        : "SEM EDIÇÃO";

    informacoes.append(titulo, edicao);

    // Tipo de publicação
    const tipo = document.createElement("span");
    tipo.className = "dev-tag";
    tipo.textContent = "QUADRINHO";

    // Data de publicação
    const data = document.createElement("span");

    if (quadrinho.data_publicacao) {

        const [ano, mes, dia] =
            quadrinho.data_publicacao.split("-");

        data.textContent = `${dia}/${mes}/${ano}`;

    } else {

        data.textContent = "SEM DATA";

    }

    // Área dos botões
    const acoes = document.createElement("div");
    acoes.className = "dev-item-acoes";

    // Botão de edição
    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "botao-retro";
    editar.textContent = "EDITAR";
 // SEPARAÇÃO DE LINHAS //
   
// Abre o quadrinho selecionado para edição
editar.addEventListener("click", async () => {

    if (botaoPublicar.disabled) {
        return;
    }

    try {

        botaoPublicar.disabled = true;
        formulario.inert = true;

        await iniciarEdicaoQuadrinho(quadrinho.id);

    } finally {

        botaoPublicar.disabled = false;
        formulario.inert = false;

    }

});

    // Botão de exclusão
    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.className = "botao-retro";
    excluir.textContent = "EXCLUIR";
   
    // Executa a exclusão lógica do quadrinho
      excluir.addEventListener("click", () => {
       excluirQuadrinho(quadrinho, excluir);
      });

    acoes.append(editar, excluir);

    artigo.append(
        id,
        informacoes,
        tipo,
        data,
        acoes
    );

    return artigo;
}


/* ==========================================================
   8. CARREGAR QUADRINHOS

   Responsabilidades:
   - Consultar os quadrinhos cadastrados no Supabase.
   - Ignorar publicações excluídas.
   - Ordenar pelos registros mais recentes.
   - Atualizar o contador de publicações.
   - Exibir os cartões no painel editorial.
   - Informar possíveis erros de carregamento.
========================================================== */

async function carregarQuadrinhos() {

    const lista =
        document.getElementById("quadrinhos-lista");

    const contador =
        document.getElementById("quadrinhos-total");

    if (!lista || !contador) {
        return;
    }

    lista.textContent = "CARREGANDO QUADRINHOS...";

    try {

        const { data, error } = await supabase
            .from("quadrinhos")
            .select(`
                id,
                titulo,
                edicao,
                data_publicacao
            `)
            .is("excluido_em", null)
            .order("criado_em", {
                ascending: false
            });

        if (error) {
            throw error;
        }

        lista.replaceChildren();

        // Atualiza o contador de registros
        contador.textContent =
            String(data.length).padStart(3, "0") +
            (data.length === 1 ? " REGISTRO" : " REGISTROS");

        // Verifica se existem publicações
        if (data.length === 0) {

            lista.textContent =
                "NENHUM QUADRINHO ENCONTRADO.";

            return;
        }

        // Monta os cartões antes de inseri-los na página
        const fragmento = document.createDocumentFragment();

        for (const quadrinho of data) {

            fragmento.appendChild(
                criarCartaoQuadrinho(quadrinho)
            );

        }

        lista.appendChild(fragmento);

    } catch (erro) {

        console.error(
            "[OZZY] Erro ao carregar quadrinhos:",
            erro
        );

        contador.textContent = "--- REGISTROS";

        lista.textContent =
            "ERRO AO CARREGAR QUADRINHOS.";
    }
}


/* ==========================================================
   9. INICIALIZAR LISTAGEM

   Responsabilidade:
   - Carregar automaticamente os quadrinhos ao abrir
     o painel editorial.
========================================================== */

carregarQuadrinhos();

/* ==========================================================
   10. INICIAR EDIÇÃO DE QUADRINHO

   Executada quando o editor clica em EDITAR.

   Responsabilidades:
   - Buscar o quadrinho no Supabase.
   - Impedir a edição de registros excluídos.
   - Preencher automaticamente o formulário.
   - Preservar a imagem existente.
   - Alterar o botão de publicação.
   - Direcionar o editor ao formulário.
========================================================== */

async function iniciarEdicaoQuadrinho(id) {

    try {

        const { data, error } = await supabase
            .from("quadrinhos")
            .select(`
                id,
                titulo,
                data_publicacao,
                edicao,
                imagem_url,
                descricao,
                destaque
            `)
            .eq("id", id)
            .is("excluido_em", null)
            .single();

        if (error) {
            throw error;
        }

        if (!data) {
            throw new Error(
                "Quadrinho não encontrado."
            );
        }

        // Armazena os dados da edição
        quadrinhoEmEdicao = data.id;
        imagemAtualQuadrinho = data.imagem_url;

        // Preenche o título
        document.getElementById(
            "quadrinho-titulo"
        ).value = data.titulo || "";

        // Preenche a data
        document.getElementById(
            "quadrinho-data"
        ).value = data.data_publicacao || "";

        // Preenche a edição
        document.getElementById(
            "quadrinho-edicao"
        ).value = data.edicao || "";

        // Preenche a descrição
        document.getElementById(
            "quadrinho-descricao"
        ).value = data.descricao || "";

        // Atualiza o destaque
        document.getElementById(
            "quadrinho-destaque"
        ).checked = Boolean(data.destaque);

        // Limpa arquivos selecionados anteriormente
        document.getElementById(
            "quadrinho-imagem"
        ).value = "";

        // Exibe a imagem atual do quadrinho
        const preview = document.getElementById(
            "preview-quadrinho-imagem"
        );

        preview.replaceChildren();

        if (imagemAtualQuadrinho) {

            const imagem = document.createElement("img");

            imagem.src = imagemAtualQuadrinho;
            imagem.alt = data.titulo;

            imagem.style.maxWidth = "100%";
            imagem.style.maxHeight = "100%";
            imagem.style.objectFit = "contain";

            preview.appendChild(imagem);

        } else {

            preview.textContent = "SEM IMAGEM";

        }

        // Altera o botão principal
        botaoPublicar.textContent = "SALVAR ALTERAÇÕES";

        // Altera o botão de limpeza
        document.getElementById(
            "quadrinho-limpar"
        ).textContent = "CANCELAR EDIÇÃO";

        // Direciona o editor ao formulário
        formulario.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (erro) {

        console.error(
            "[OZZY] Erro ao editar quadrinho:",
            erro
        );

        window.alert(
            "Não foi possível carregar o quadrinho."
        );

    }
}

/* ==========================================================
   11. LIMPAR FORMULÁRIO E CANCELAR EDIÇÃO

   Responsabilidades:
   - Cancelar a edição atual.
   - Limpar os campos do formulário.
   - Remover a imagem da pré-visualização.
   - Restaurar os botões originais.
   - Preservar os dados armazenados no Supabase.
========================================================== */

function limparFormularioQuadrinho() {

    if (botaoPublicar.disabled) {
        return;
    }

    // Solicita confirmação durante uma edição
    if (quadrinhoEmEdicao !== null) {

        const confirmar = window.confirm(
            "Deseja cancelar a edição?\n\n" +
            "As alterações não salvas serão perdidas."
        );

        if (!confirmar) {
            return;
        }

    }

    // Limpa as variáveis de edição
    quadrinhoEmEdicao = null;
    imagemAtualQuadrinho = null;

    // Limpa os campos
    formulario.reset();

    // Restaura a pré-visualização
    const preview = document.getElementById(
        "preview-quadrinho-imagem"
    );

    preview.replaceChildren();

    const aviso = document.createElement("span");

    aviso.textContent = "SEM IMAGEM";

    preview.appendChild(aviso);

    // Restaura os botões
    botaoPublicar.textContent = "PUBLICAR";

    document.getElementById(
        "quadrinho-limpar"
    ).textContent = "LIMPAR";

}

/* ==========================================================
   12. INICIALIZAR BOTÃO DE LIMPEZA

   Conecta o botão LIMPAR ou CANCELAR EDIÇÃO
   à função de limpeza do formulário.
========================================================== */

document.getElementById(
    "quadrinho-limpar"
)?.addEventListener(
    "click",
    limparFormularioQuadrinho
);

/* ==========================================================
   13. EXCLUSÃO LÓGICA DE QUADRINHOS

   Responsabilidades:
   - Solicitar confirmação antes da exclusão.
   - Validar a sessão do editor.
   - Registrar a data e o responsável pela exclusão.
   - Preservar o registro e a imagem no Supabase.
   - Permitir futura recuperação administrativa.
   - Atualizar automaticamente a listagem.
========================================================== */

async function excluirQuadrinho(quadrinho, botao) {

    if (botaoPublicar.disabled || botao.disabled) {
        return;
    }

    const emEdicao =
        quadrinhoEmEdicao === quadrinho.id;

    const aviso = emEdicao
        ? "\nAs alterações não salvas serão descartadas."
        : "";

    // Solicita confirmação
    const confirmacao = window.confirm(
        'Excluir “' + quadrinho.titulo + '” da lista?' +
        '\nO registro e a imagem serão preservados.' +
        aviso
    );

    if (!confirmacao) {
        return;
    }

    // Bloqueia operações simultâneas
    botaoPublicar.disabled = true;
    formulario.inert = true;

    botao.disabled = true;
    botao.textContent = "EXCLUINDO...";

    try {

        // Verifica a sessão do editor
        const { data, error: erroSessao } =
            await supabase.auth.getUser();

        if (erroSessao || !data?.user) {
            throw new Error(
                "Faça login novamente."
            );
        }

        // Registra a exclusão no banco de dados
        const { data: registros, error } = await supabase
            .from("quadrinhos")
            .update({
                excluido_em: new Date().toISOString(),
                excluido_por: data.user.id
            })
            .eq("id", quadrinho.id)
            .is("excluido_em", null)
            .select("id");

        if (error) {
            throw error;
        }

        if (registros?.length !== 1) {
            throw new Error(
                "Registro indisponível ou sem permissão."
            );
        }

        // Atualiza a listagem
        await carregarQuadrinhos();

    } catch (erro) {

        console.error(
            "[OZZY] Erro ao excluir quadrinho",
            erro
        );

        window.alert(
            "Não foi possível excluir. " +
            erro.message
        );

        return;

    } finally {

        // Libera novamente os controles
        botaoPublicar.disabled = false;
        formulario.inert = false;

        botao.disabled = false;
        botao.textContent = "EXCLUIR";

    }

    // Limpa o formulário se o quadrinho excluído
    // estiver aberto para edição
    if (emEdicao) {

        quadrinhoEmEdicao = null;

        limparFormularioQuadrinho();

    }

    window.alert(
        "Quadrinho excluído com sucesso!"
    );

}

/* ==========================================================
   14. PRÉ-VISUALIZAÇÃO AUTOMÁTICA DE IMAGENS

   Responsabilidades:
   - Exibir a imagem selecionada antes da publicação.
   - Permitir a reprodução de GIFs animados.
   - Validar o formato e o tamanho da imagem.
   - Preservar as proporções originais.
   - Evitar uploads desnecessários ao Supabase.
========================================================== */

function atualizarPreviewQuadrinho() {

    const campo = document.getElementById(
        "quadrinho-imagem"
    );

    const preview = document.getElementById(
        "preview-quadrinho-imagem"
    );

    const arquivo = campo.files[0];

    // Formatos permitidos
    const formatos = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif"
    ];

    // Validação do arquivo selecionado
    if (arquivo && !formatos.includes(arquivo.type)) {

        window.alert(
            "Selecione uma imagem JPG, PNG, WEBP ou GIF."
        );

        campo.value = "";

    } else if (
        arquivo && arquivo.size > 10 * 1024 * 1024
    ) {

        window.alert(
            "A imagem deve ter no máximo 10 MB."
        );

        campo.value = "";

    }

    // Limpa a visualização anterior
    preview.replaceChildren();

    const selecionado = campo.files[0];

    // Restaura a imagem existente durante uma edição
    if (!selecionado && !imagemAtualQuadrinho) {

        const aviso = document.createElement("span");

        aviso.textContent = "SEM IMAGEM";

        preview.appendChild(aviso);

        return;
    }

    // Cria a visualização da imagem
    const imagem = document.createElement("img");

    imagem.alt = "Pré-visualização do quadrinho";

    imagem.style.maxWidth = "100%";
    imagem.style.maxHeight = "100%";
    imagem.style.objectFit = "contain";
    imagem.style.display = "block";

    if (selecionado) {

        const endereco = URL.createObjectURL(
            selecionado
        );

        imagem.onload = () => {
            URL.revokeObjectURL(endereco);
        };

        imagem.onerror = () => {

            URL.revokeObjectURL(endereco);

            if (!preview.contains(imagem)) return;

            campo.value = "";

            window.alert(
                "Não foi possível carregar a imagem."
            );

            atualizarPreviewQuadrinho();
        };

        imagem.src = endereco;

    } else {

        imagem.src = imagemAtualQuadrinho;

    }

    preview.appendChild(imagem);
}


/* ==========================================================
   15. INICIALIZAR PRÉ-VISUALIZAÇÃO

   Atualiza automaticamente a imagem sempre que
   o editor seleciona um novo arquivo.
========================================================== */

document.getElementById(
    "quadrinho-imagem"
)?.addEventListener(
    "change",
    atualizarPreviewQuadrinho
);

/* ==========================================================
   16. PRÉ-VISUALIZAÇÃO COMPLETA DO QUADRINHO

   Responsabilidades:
   - Coletar os dados atuais do formulário.
   - Exibir uma janela de pré-visualização.
   - Permitir imagens locais e já publicadas.
   - Preservar GIFs animados.
   - Manter os dados do formulário intactos.
   - Evitar alterações no Supabase.
========================================================== */

function abrirPreviaQuadrinho() {

    const q = coletarDadosQuadrinho();

    const arquivo = document.getElementById(
        "quadrinho-imagem"
    ).files[0];

    const url = arquivo
        ? URL.createObjectURL(arquivo)
        : imagemAtualQuadrinho;

    // Cria a janela de pré-visualização
    const janela = document.createElement("dialog");

    janela.className = "dev-janela";

    janela.setAttribute(
        "aria-labelledby",
        "titulo-previa"
    );

    janela.style.cssText = `
        width: min(720px, 92vw);
        max-height: 88vh;
        margin: auto;
        padding: 0;
        overflow: auto;
        overflow-wrap: anywhere;
        color: #49382e;
    `;

    // Estrutura visual da janela
    janela.innerHTML = `

        <div class="dev-barra"
             style="position:sticky;top:0">

            <span>
                PRÉVIA // QUADRINHO
            </span>

            <form method="dialog">

                <button class="botao-retro" autofocus>
                    FECHAR
                </button>

            </form>

        </div>

        <div class="dev-conteudo">

            <small></small>

            <h2
                id="titulo-previa"
                style="margin:10px 0">
            </h2>

            <div class="arte"></div>

            <p style="
                white-space:pre-wrap;
                margin-top:12px;">
            </p>

        </div>

    `;

    // Formata a data de publicação
    const data = q.data_publicacao
        ? q.data_publicacao.split("-").reverse().join("/")
        : "SEM DATA";

    // Exibe edição, data e destaque
    janela.querySelector("small").textContent = [

        q.edicao
            ? "EDIÇÃO " + q.edicao
            : "SEM EDIÇÃO",

        data,

        q.destaque
            ? "DESTAQUE"
            : ""

    ].filter(Boolean).join(" • ");

    // Exibe o título
    janela.querySelector("h2").textContent =
        q.titulo || "SEM TÍTULO";

    // Exibe a descrição
    janela.querySelector("p").textContent =
        q.descricao || "";

    // Prepara a imagem do quadrinho
    const arte = janela.querySelector(".arte");

    if (url) {

        const img = new Image();

        img.alt = q.titulo || "Quadrinho";

        img.style.cssText = `
            display: block;
            max-width: 100%;
            height: auto;
            margin: auto;
        `;

        img.onerror = () => {

            arte.textContent =
                "Não foi possível carregar a imagem.";

        };

        img.src = url;

        arte.appendChild(img);

    } else {

        arte.textContent = "SEM IMAGEM";

    }

    // Libera os recursos temporários ao fechar
    janela.addEventListener("close", () => {

        if (arquivo) {
            URL.revokeObjectURL(url);
        }

        janela.remove();

    }, { once: true });

    // Abre a janela sobre o painel
    document.body.appendChild(janela);

    janela.showModal();

}


/* ==========================================================
   17. INICIALIZAR BOTÃO DE PRÉ-VISUALIZAÇÃO

   Conecta o botão PRÉ-VISUALIZAR à janela
   de apresentação do quadrinho.
========================================================== */

document.getElementById(
    "quadrinho-preview"
).addEventListener(
    "click",
    abrirPreviaQuadrinho
);

/* ==========================================================
   ACESSO DIRETO PELO PAINEL EDITORIAL

   Abre automaticamente o quadrinho selecionado
   na área de atividade recente.
========================================================== */

import { abrirPeloPainel } from "./proteger-editor.js";

abrirPeloPainel(iniciarEdicaoQuadrinho);
