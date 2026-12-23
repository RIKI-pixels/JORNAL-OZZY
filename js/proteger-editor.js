
/* ==========================================================
   JORNAL OZZY — PROTEÇÃO DO SISTEMA EDITORIAL

   Responsabilidades:
   - Verificar a sessão do usuário.
   - Confirmar que possui perfil editorial.
   - Bloquear a visualização do painel sem autorização.
   - Redirecionar usuários não autorizados.
========================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";


/* ==========================================================
   1. CONFIGURAÇÃO DO SUPABASE
========================================================== */

const SUPABASE_URL = "https://djcbfumizeojyiifecik.supabase.co";

const SUPABASE_KEY = "sb_publishable_Z-NFJxfxXl53L0DbejvmOQ_1q-_ZVc_";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);


/* ==========================================================
   2. REDIRECIONAMENTO DE ACESSO

   Executada quando o usuário não possui autorização.

   Responsabilidade:
   - Encerrar a sessão local, quando necessário.
   - Enviar o visitante para a página inicial.
========================================================== */

async function bloquearAcesso() {
    await supabase.auth.signOut({ scope: "local" });

    window.location.replace("../index.html");
}



/* ==========================================================
   3. VERIFICAÇÃO DO EDITOR

   Responsabilidades:
   - Validar a identidade do usuário.
   - Consultar as permissões editoriais.
   - Medir o tempo de cada operação.
   - Liberar o painel após autorização.
========================================================== */

async function verificarAcessoEditorial() {
    const inicio = performance.now();

    try {
        /* 3.1 — Validar identidade */
        const inicioUsuario = performance.now();

        const { data, error } = await supabase.auth.getUser();

        console.log(
            "[OZZY] Validação do usuário:",
            Math.round(performance.now() - inicioUsuario),
            "ms"
        );

        if (error || !data.user) {
            await bloquearAcesso();
            return;
        }

        /* 3.2 — Consultar permissões */
        const inicioPerfil = performance.now();

        const { data: perfil, error: erroPerfil } = await supabase
            .from("perfis")
            .select("nome, cargo")
            .eq("id", data.user.id)
            .single();

        console.log(
            "[OZZY] Consulta do perfil:",
            Math.round(performance.now() - inicioPerfil),
            "ms"
        );

        if (
            erroPerfil ||
            !perfil ||
            !["editor", "administrador"].includes(perfil.cargo)
        ) {
            await bloquearAcesso();
            return;
        }

/* ==========================================================
   3.3 — LIBERAR ACESSO ADMINISTRATIVO

   Executado após validar a sessão e o cargo.

   Responsabilidades:
   - Identificar se o usuário é administrador.
   - Exibir o botão ADMINISTRAÇÃO somente nesse caso.
   - Manter o botão oculto para editores comuns.
========================================================== */

const menuAdministracao =
    document.getElementById("menu-administracao");

if (
    menuAdministracao &&
    perfil.cargo === "administrador"
) {
    menuAdministracao.hidden = false;
    menuAdministracao.style.display = "";
}

/* ==========================================================
   IDENTIFICAÇÃO DO OPERADOR

   Responsabilidades:
   - Exibir o nome do usuário conectado.
   - Identificar o cargo editorial.
   - Atualizar automaticamente o cabeçalho.
   - Reutilizar os dados da autenticação existente.
   - Preservar a identidade visual do painel.
========================================================== */

const cargoOperador =
    document.querySelector(".dev-status > span");

const nomeOperador =
    document.querySelector(".dev-status > strong");

if (cargoOperador && nomeOperador) {

    // Exibe o cargo em letras maiúsculas
    cargoOperador.textContent =
        perfil.cargo.toUpperCase();

    // Exibe o nome cadastrado no Supabase
    nomeOperador.textContent =
        perfil.nome?.trim() || "REDAÇÃO";

}

/* ==========================================================
   3.4 — LIBERAR PAINEL EDITORIAL

   Executado após a validação das permissões.

   Responsabilidade:
   - Tornar a página visível ao usuário autorizado.
========================================================== */

document.documentElement.style.visibility = "visible";

       atualizarContadorEditorial("noticias");

      atualizarContadorEditorial("quadrinhos");

 // Carrega as últimas publicações da redação
carregarAtividadeRecente();

        console.log(
            "[OZZY] Tempo total da proteção:",
            Math.round(performance.now() - inicio),
            "ms"
        );
       // Confirma que o acesso editorial foi autorizado
return true;

    } catch (erro) {
        console.error("[OZZY] Erro de acesso:", erro);
        await bloquearAcesso();
    }
}



/* ==========================================================
   4. INICIALIZAÇÃO DA PROTEÇÃO

   Inicia a verificação assim que o módulo é carregado.
========================================================== */

// Compartilha o resultado da verificação de acesso
const acessoEditorial = verificarAcessoEditorial();


/* ==========================================================
   ABRIR PUBLICAÇÃO PELO PAINEL

   Responsabilidades:
   - Identificar o registro recebido pela URL.
   - Aguardar a autorização editorial.
   - Validar o identificador da publicação.
   - Abrir automaticamente o modo de edição.
   - Evitar a reabertura ao atualizar a página.
========================================================== */

export async function abrirPeloPainel(iniciarEdicao) {

    const url = new URL(window.location.href);

    const id = url.searchParams.get("id");

    // Verifica se existe uma publicação selecionada
    if (id === null || !(await acessoEditorial)) {
        return;
    }

    // Remove o identificador da URL sem recarregar
    url.searchParams.delete("id");

    history.replaceState(
        history.state,
        "",
        url.href
    );

    // Verifica o formato UUID do Supabase
    const uuid =
        /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

    if (!uuid.test(id)) {

        window.alert(
            "Identificador de publicação inválido."
        );

        return;
    }

    // Bloqueia interações durante o carregamento
    const area = document.querySelector("main");

    if (area) {
        area.inert = true;
    }

    try {

        // Executa a função de edição correspondente
        await iniciarEdicao(id);

    } finally {

        // Libera novamente o painel
        if (area) {
            area.inert = false;
        }

    }
}

/* ==========================================================
   5. CONTADORES DO PAINEL EDITORIAL

   Responsabilidades:
   - Consultar o total de notícias e quadrinhos.
   - Ignorar publicações excluídas.
   - Preservar a numeração de três dígitos.
   - Evitar o carregamento desnecessário de conteúdo.
   - Executar somente nas páginas com contadores.
========================================================== */

async function atualizarContadorEditorial(tabela) {

    const campo = document.getElementById(
        "total-" + tabela
    );

    // Interrompe caso a página não possua o contador
    if (!campo) {
        return;
    }

    // Indicador de carregamento
    campo.textContent = "...";

    try {

        // Consulta somente a quantidade de registros
        const { count, error } = await supabase
            .from(tabela)
            .select("id", {
                count: "exact",
                head: true
            })
            .is("excluido_em", null);

        if (error) {
            throw error;
        }

        if (count == null) {
            throw new Error(
                "Contagem indisponível."
            );
        }

        // Formatação numérica retrô
        campo.textContent =
            String(count).padStart(3, "0");

    } catch (erro) {

        campo.textContent = "---";

        console.error(
            "[OZZY] Erro ao contar " + tabela,
            erro
        );

    }
}

/* ==========================================================
   6. BUSCAR PUBLICAÇÕES RECENTES

   Responsabilidades:
   - Consultar notícias ou quadrinhos.
   - Ignorar registros excluídos.
   - Ordenar pela data de criação.
   - Limitar a consulta aos quatro últimos registros.
========================================================== */

async function buscarRecentes(tabela) {

    const { data, error } = await supabase
        .from(tabela)
        .select("id, titulo, criado_em")
        .is("excluido_em", null)
        .order("criado_em", {
            ascending: false
        })
        .order("id", {
            ascending: false
        })
        .limit(4);

    if (error) {
        throw error;
    }

    return data.map(item => ({
        ...item,
        tabela
    }));
}


/* ==========================================================
   7. CRIAR LINHA DE ATIVIDADE

   Responsabilidades:
   - Identificar o tipo de publicação.
   - Preservar o padrão visual do painel.
   - Exibir título, data e horário de criação.
   - Preparar o botão ABRIR.
========================================================== */

function criarLinhaAtividade(item) {

    const linha = document.createElement("article");

    linha.className = "dev-atividade-item";

    linha.innerHTML = `

        <span class="dev-atividade-tipo"></span>

        <div>
            <strong></strong>
            <small></small>
        </div>

        <a class="botao-retro">
            ABRIR
        </a>

    `;

    // Identifica o tipo da publicação
    const tipo = linha.querySelector("span");

    const quadrinho = item.tabela === "quadrinhos";

    tipo.textContent = quadrinho
        ? "QUADRINHO"
        : "NOTÍCIA";

    // Aplica a cor específica dos quadrinhos
    if (quadrinho) {

        tipo.classList.add("dev-tipo-quadrinho");

    }

    // Exibe o título
    linha.querySelector("strong").textContent =
        item.titulo || "SEM TÍTULO";

    // Formata a data e o horário
    linha.querySelector("small").textContent =
        new Date(item.criado_em).toLocaleString(
            "pt-BR",
            {
                dateStyle: "short",
                timeStyle: "short"
            }
        );

    // Prepara o acesso direto ao editor
    linha.querySelector("a").href =
        item.tabela + ".html?id=" +
        encodeURIComponent(item.id);

    return linha;
}


/* ==========================================================
   8. CARREGAR ATIVIDADE RECENTE

   Responsabilidades:
   - Consultar simultaneamente as duas tabelas.
   - Combinar notícias e quadrinhos.
   - Ordenar os registros mais recentes.
   - Exibir as quatro últimas publicações.
   - Tratar erros e ausência de registros.
========================================================== */

async function carregarAtividadeRecente() {

    const lista = document.getElementById(
        "atividade-recente"
    );

    // Executa somente no painel principal
    if (!lista) {
        return;
    }

    lista.textContent = "CARREGANDO PUBLICAÇÕES...";

    try {

        // Consulta as duas tabelas simultaneamente
        const grupos = await Promise.all([

            buscarRecentes("noticias"),

            buscarRecentes("quadrinhos")

        ]);

        // Combina e ordena as publicações
        const itens = grupos.flat()
            .sort((a, b) =>
                Date.parse(b.criado_em) -
                Date.parse(a.criado_em)
            )
            .slice(0, 4);

        // Verifica se existem publicações
        if (!itens.length) {

            lista.textContent =
                "NENHUMA PUBLICAÇÃO ENCONTRADA.";

            return;
        }

        // Preenche a listagem
        lista.replaceChildren(
            ...itens.map(criarLinhaAtividade)
        );

    } catch (erro) {

        console.error(
            "[OZZY] Erro na atividade recente",
            erro
        );

        lista.textContent =
            "ERRO AO CARREGAR PUBLICAÇÕES.";

    }
}

/* ==========================================================
   ACESSO DIRETO PELO PAINEL EDITORIAL

   Abre automaticamente a notícia selecionada
   na área de atividade recente.
========================================================== */

import { abrirPeloPainel } from "./proteger-editor.js";

abrirPeloPainel(iniciarEdicaoNoticia);
