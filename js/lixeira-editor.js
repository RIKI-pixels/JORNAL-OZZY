
/* ==========================================================
   JORNAL OZZY — LIXEIRA EDITORIAL

   Responsabilidades:
   - Consultar notícias excluídas no Supabase.
   - Exibir os registros na lixeira.
   - Preparar a restauração de publicações.

   A restauração será implementada posteriormente.
========================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://djcbfumizeojyiifecik.supabase.co";

const SUPABASE_KEY = "sb_publishable_Z-NFJxfxXl53L0DbejvmOQ_1q-_ZVc_";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);



/* ==========================================================
   RESTAURAR NOTÍCIA EXCLUÍDA

   Executada quando o administrador clica em RESTAURAR.

   Responsabilidades:
   - Solicitar confirmação da restauração.
   - Validar a sessão e o cargo do usuário.
   - Remover as informações de exclusão lógica.
   - Atualizar a listagem da lixeira.

   A autorização definitiva também depende das
   políticas RLS configuradas no Supabase.
========================================================== */

async function restaurarNoticia(id) {
    const confirmado = window.confirm(
        "Deseja restaurar esta notícia?"
    );

    if (!confirmado) {
        return;
    }

    try {
        const { data: usuario, error: erroUsuario } =
            await supabase.auth.getUser();

        if (erroUsuario || !usuario.user) {
            throw new Error("Sessão inválida.");
        }

        const { data: perfil, error: erroPerfil } =
            await supabase
                .from("perfis")
                .select("cargo")
                .eq("id", usuario.user.id)
                .single();

        if (
            erroPerfil ||
            perfil?.cargo !== "administrador"
        ) {
            throw new Error(
                "Apenas administradores podem restaurar notícias."
            );
        }

        const { data, error } = await supabase
            .from("noticias")
            .update({
                excluido_em: null,
                excluido_por: null,
                atualizado_por: usuario.user.id
            })
            .eq("id", id)
            .not("excluido_em", "is", null)
            .select("id");

        if (error) {
            throw error;
        }

        if (!data || data.length !== 1) {
            throw new Error(
                "A notícia não foi restaurada. Verifique as permissões."
            );
        }

        window.alert("Notícia restaurada com sucesso!");

        await carregarLixeira();

    } catch (erro) {
        console.error(
            "[OZZY] Erro ao restaurar notícia:",
            erro
        );

        window.alert(
            "Não foi possível restaurar a notícia: " +
            erro.message
        );
    }
}


/* ==========================================================
   CRIAR CARTÃO DE NOTÍCIA EXCLUÍDA

   Executada para cada notícia retornada pelo Supabase.

   Responsabilidades:
   - Exibir informações da publicação.
   - Identificar o registro excluído.
   - Preparar o botão RESTAURAR.
========================================================== */

function criarCartaoLixeira(noticia) {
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
    data.textContent = noticia.excluido_em
        ? new Date(noticia.excluido_em).toLocaleDateString("pt-BR")
        : "SEM DATA";

    const acoes = document.createElement("div");
    acoes.className = "dev-item-acoes";

const restaurar = document.createElement("button");

restaurar.type = "button";
restaurar.className = "botao-retro";
restaurar.textContent = "RESTAURAR";

restaurar.addEventListener("click", () => {
    restaurarNoticia(noticia.id);
});

acoes.appendChild(restaurar);

    artigo.append(id, informacoes, categoria, data, acoes);

    return artigo;
}


/* ==========================================================
   CARREGAR NOTÍCIAS EXCLUÍDAS

   Executada ao abrir a lixeira.

   Responsabilidades:
   - Buscar registros com excluido_em preenchido.
   - Ordenar pelas exclusões mais recentes.
   - Atualizar a contagem de registros.
   - Exibir os cartões encontrados.
========================================================== */

async function carregarLixeira() {
    const lista = document.getElementById("lixeira-noticias-lista");
    const contador = document.getElementById("lixeira-total");

    if (!lista || !contador) {
        return;
    }

    lista.textContent = "CARREGANDO LIXEIRA...";

    try {
        const { data: noticias, error } = await supabase
            .from("noticias")
            .select("id, titulo, autor, categoria, excluido_em")
            .not("excluido_em", "is", null)
            .order("excluido_em", { ascending: false });

        if (error) {
            throw error;
        }

        lista.replaceChildren();

        contador.textContent =
            `${String(noticias.length).padStart(3, "0")} REGISTROS`;

        if (noticias.length === 0) {
            lista.textContent = "NENHUMA NOTÍCIA EXCLUÍDA.";
            return;
        }

        const fragmento = document.createDocumentFragment();

        noticias.forEach((noticia) => {
            fragmento.appendChild(criarCartaoLixeira(noticia));
        });

        lista.appendChild(fragmento);

    } catch (erro) {
        console.error("[OZZY] Erro ao carregar lixeira:", erro);
        lista.textContent = "ERRO AO CARREGAR LIXEIRA.";
    }
}


/* ==========================================================
   INICIALIZAÇÃO

   Executa a consulta ao carregar a página.
========================================================== */

carregarLixeira();

/* ==========================================================
   VERIFICAR ADMINISTRADOR

   Responsabilidades:
   - Validar a sessão atual.
   - Consultar o cargo do usuário.
   - Permitir acesso administrativo aos quadrinhos.
========================================================== */

async function obterAdminQuadrinhos() {

    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user) {
        throw new Error("Faça login novamente.");
    }

    const { data: perfil, error: erro } = await supabase
        .from("perfis")
        .select("cargo")
        .eq("id", data.user.id)
        .single();

    if (erro || perfil?.cargo !== "administrador") {
        throw new Error(
            "Não foi possível confirmar o acesso administrativo."
        );
    }

    return data.user.id;
}

/* ==========================================================
   RESTAURAR QUADRINHO EXCLUÍDO

   Responsabilidades:
   - Solicitar confirmação ao administrador.
   - Validar a autorização administrativa.
   - Remover os dados de exclusão lógica.
   - Preservar a imagem e a autoria original.
   - Atualizar automaticamente a lixeira.
========================================================== */

async function restaurarQuadrinho(q, botao) {

    if (botao.disabled || !window.confirm(
        'Restaurar o quadrinho “' + q.titulo + '”?'
    )) {
        return;
    }

    botao.disabled = true;
    botao.textContent = "RESTAURANDO...";

    try {

        const adminId = await obterAdminQuadrinhos();

        const { data, error } = await supabase
            .from("quadrinhos")
            .update({
                excluido_em: null,
                excluido_por: null,
                atualizado_por: adminId
            })
            .eq("id", q.id)
            .eq("excluido_em", q.excluido_em)
            .select("id");

        if (error) {
            throw error;
        }

        if (data?.length !== 1) {
            throw new Error(
                "Registro alterado ou sem permissão. Atualize a página."
            );
        }

        await carregarLixeiraQuadrinhos();

        window.alert(
            "Quadrinho restaurado com sucesso!"
        );

    } catch (erro) {

        console.error(
            "[OZZY] Falha na restauração",
            erro
        );

        window.alert(
            "Não foi possível restaurar. " +
            erro.message
        );

    } finally {

        botao.disabled = false;
        botao.textContent = "RESTAURAR";

    }
}

/* ==========================================================
   CRIAR CARTÃO DE QUADRINHO EXCLUÍDO

   Responsabilidades:
   - Exibir identificação, título e edição.
   - Informar a data de exclusão.
   - Disponibilizar o botão RESTAURAR.
   - Manter o padrão visual do painel editorial.
========================================================== */

function criarCartaoQuadrinhoExcluido(q) {

    const linha = document.createElement("article");

    linha.className = "dev-publicacao-item";

    linha.innerHTML = `
        <span class="dev-id"></span>

        <div>
            <strong></strong>
            <small></small>
        </div>

        <span class="dev-tag">
            QUADRINHO
        </span>

        <span class="data-exclusao"></span>

        <div class="dev-item-acoes">
            <button type="button" class="botao-retro">
                RESTAURAR
            </button>
        </div>
    `;

    // Identificação
    linha.querySelector(".dev-id").textContent =
        String(q.id).slice(0, 8);

    // Título
    linha.querySelector("strong").textContent =
        q.titulo || "SEM TÍTULO";

    // Edição
    linha.querySelector("small").textContent =
        q.edicao
            ? "EDIÇÃO " + q.edicao
            : "SEM EDIÇÃO";

    // Data da exclusão
    linha.querySelector(".data-exclusao").textContent =
        new Date(q.excluido_em)
            .toLocaleDateString("pt-BR");

    // Botão de restauração
    const botao = linha.querySelector("button");

    botao.addEventListener("click", () => {
        restaurarQuadrinho(q, botao);
    });

    return linha;
}

/* ==========================================================
   CARREGAR LIXEIRA DE QUADRINHOS

   Responsabilidades:
   - Consultar quadrinhos excluídos no Supabase.
   - Ordenar pelas exclusões mais recentes.
   - Atualizar o contador de registros.
   - Exibir os cartões de recuperação.
   - Informar possíveis erros de carregamento.
========================================================== */

async function carregarLixeiraQuadrinhos() {

    const lista = document.getElementById(
        "lixeira-quadrinhos-lista"
    );

    const total = document.getElementById(
        "lixeira-quadrinhos-total"
    );

    if (!lista || !total) {
        return;
    }

    lista.textContent = "CARREGANDO QUADRINHOS...";

    try {

        await obterAdminQuadrinhos();

        const { data, error } = await supabase
            .from("quadrinhos")
            .select("id, titulo, edicao, excluido_em")
            .not("excluido_em", "is", null)
            .order("excluido_em", {
                ascending: false
            });

        if (error) {
            throw error;
        }

        // Atualiza o contador
        total.textContent =
            String(data.length).padStart(3, "0") +
            (data.length === 1
                ? " REGISTRO"
                : " REGISTROS");

        // Exibe os quadrinhos excluídos
        lista.replaceChildren(
            ...data.map(criarCartaoQuadrinhoExcluido)
        );

        if (!data.length) {

            lista.textContent =
                "NENHUM QUADRINHO EXCLUÍDO.";

        }

    } catch (erro) {

        console.error(
            "[OZZY] Falha na lixeira de quadrinhos",
            erro
        );

        total.textContent = "--- REGISTROS";

        lista.textContent =
            "ERRO AO CARREGAR QUADRINHOS.";

    }
}


/* ==========================================================
   INICIALIZAR LIXEIRA DE QUADRINHOS

   Executa a consulta ao abrir a área administrativa.
========================================================== */

carregarLixeiraQuadrinhos();
