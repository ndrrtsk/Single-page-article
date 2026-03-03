// js/routes.js
import Mustache from "./mustache.js";
import processOpnFrmData from "./addOpinion.js";

const ARTICLES_PER_PAGE = 20;
let totalArticles = 0;
const FEEDBACK_KEY = "mySkodaFeedback"; // централізований ключ localStorage
const LOCAL_ART_KEY = "myLocalArticles";
const urlBase = "http://192.168.56.101/api"; // base API URL (used for server delete/fetch

// NEW: hidden tag assigned to every new/local article (never shown in UI)
const SERVER_FILTER_TAG = "my_hidden_blog_tag";

// Твої 3 статті — жорстко закодовані (найнадійніше!)
const MY_ARTICLES = [
    {
        id: 1,
        title: "Autosalon Škoda – prehľad najobľúbenejších modelov 2025",
        author: "Andrii Rytskyi",
        createdAt: "2025-04-05",
        contentPreview: "Škoda Octavia, Fabia, Superb a Kodiaq – prehľad predajnosti, výhod a technických údajov najpredávanejších modelov."
    },
    {
        id: 4,
        title: "História značky Škoda – od Laurin & Klement po dnešok",
        author: "Andrii Rytskyi",
        createdAt: "2025-03-20",
        contentPreview: "Príbeh jednej z najstarších automobiliek sveta – od bicykla cez motorky až po moderné SUV."
    },
    {
        id: 3,
        title: "Budúcnosť elektromobility so značkou Škoda",
        author: "Andrii Rytskyi",
        createdAt: "2025-04-15",
        contentPreview: "Enyaq iV, nové hybridy a plán do roku 2030 – Škoda sa stáva lídrom v elektrifikácii."
    }
];

// --- Local articles helpers ---
function getLocalArticles() {
    try {
        const raw = localStorage.getItem(LOCAL_ART_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error("Invalid local articles:", e);
        return [];
    }
}
function saveLocalArticles(arr) {
    try {
        localStorage.setItem(LOCAL_ART_KEY, JSON.stringify(arr));
    } catch (e) {
        console.error("Unable to save local articles:", e);
    }
}
function findLocalArticleById(normId) {
    if (normId == null) return null;
    // accept either "123" or "local-123"
    let id = String(normId);
    if (id.startsWith("local-")) id = id.replace("local-", "");
    const list = getLocalArticles();
    return list.find(a => String(a.id) === String(id)) || null;
}

// --- Article forms handler (kept here to avoid adding new file) ---
class ArticleFormsHandler {
    constructor() {
        this.localKey = LOCAL_ART_KEY;
    }

    // Render insert form into target; returnPage optionally used for back link
    renderInsertForm(target, returnPage = 1) {
        const container = document.getElementById(target);
        if (!container) return;

        // --- ZMENA: Získanie prihláseného používateľa ---
        const user = getCurrentUser();
        const authorName = user ? user.name : "";
        // ------------------------------------------------

        const art = {
            formTitle: "Pridať nový článok",
            submitBtTitle: "Pridať článok",
            author: authorName, // <--- Použijeme meno z Google
            title: "",
            imageLink: "",
            content: "",
            tags: "",
            backLink: `#articles?page=${returnPage}`
        };
        container.innerHTML = Mustache.render(document.getElementById("template-article-form").innerHTML, art);

        this._attachForm("articleForm", -1, returnPage);
    }

    // Render edit form. articleObj should contain id/title/author/content/tags
    renderEditForm(target, articleObj, returnPage = 1) {
        const container = document.getElementById(target);
        if (!container) return;
        articleObj.formTitle = "Editácia článku";
        articleObj.submitBtTitle = "Uložiť zmeny";
        articleObj.backLink = `#article/${articleObj.id}?page=${returnPage}`;
        // ensure fields used by template exist
        articleObj.imageLink = articleObj.imageLink || "";
        articleObj.tags = articleObj.tags || "";
        articleObj.content = articleObj.content || "";
        articleObj.title = articleObj.title || "";
        articleObj.author = articleObj.author || "";

        container.innerHTML = Mustache.render(document.getElementById("template-article-form").innerHTML, articleObj);

        this._attachForm("articleForm", articleObj.id, returnPage);
    }

    // Attach submit handler for both insert (-1) and edit (id)
    _attachForm(formId, artIdRaw, returnPage = 1) {
        const form = document.getElementById(formId);
        if (!form) return;

        // If editing a server/builtin article, hide file upload UI differences are left to existing template JS (not required here)

        form.onsubmit = (ev) => {
            ev.preventDefault();

            const title = (form.querySelector("#title")?.value || "").trim();
            const author = (form.querySelector("#author")?.value || "").trim();
            const content = (form.querySelector("#content")?.value || "").trim();
            const imageLink = (form.querySelector("#imageLink")?.value || "").trim();
            // ENFORCE hidden tag (ignore any value from the hidden input)
            const tags = SERVER_FILTER_TAG;

            if (!title || !content) {
                alert("Vyplňte názov a obsah.");
                return;
            }

            // normalize id (may be like 'local-123' or numeric string)
            let normalized = String(artIdRaw);
            if (normalized.startsWith("local-")) normalized = normalized.replace("local-", "");

            const local = getLocalArticles();
            if (normalized === "-1" || artIdRaw === -1) {
                // create new local article
                const newId = Date.now();
                const obj = {
                    id: String(newId),
                    title, author, content,
                    imageLink: imageLink || null,
                    tags: tags, // store hidden tag
                    dateCreated: new Date().toISOString()
                };
                local.unshift(obj);
                saveLocalArticles(local);
                // navigate to newly created article
                window.location.hash = `#article/local-${newId}?page=${returnPage}`;
                return;
            }

            // update existing local (or create new local override for server/builtin article)
            const idx = local.findIndex(a => String(a.id) === String(normalized));
            const updated = {
                id: String(normalized),
                title, author, content,
                imageLink: imageLink || null,
                tags: tags, // always enforce hidden tag
                dateCreated: new Date().toISOString()
            };
            if (idx === -1) {
                // add as local override
                local.unshift(updated);
            } else {
                local[idx] = updated;
            }
            saveLocalArticles(local);
            window.location.hash = `#article/local-${normalized}?page=${returnPage}`;
        };

        // Cancel link in template is regular anchor backLink — no extra handling needed
    }
}

function getCurrentUser() {
    try {
        const raw = localStorage.getItem("googleUser");
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

// --- Routes: single consistent set ---
export default [
    {
        hash: "welcome",
        target: "router-view",
        getTemplate: (target) => {
            document.getElementById(target).innerHTML = document.getElementById("template-welcome").innerHTML;
            const canvas = document.getElementById('skodaText');
            if (canvas) {
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.font = 'bold 70px Arial';
                ctx.fillStyle = '#006633';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('ŠKODA', canvas.width / 2, 60);
            }
        }
    },
    {
        hash: "articles",
        target: "router-view",
        getTemplate: displayArticlesCombined
    },
    {
        hash: "opinions",
        target: "router-view",
        getTemplate: createHtml4opinions
    },
    // View single article: #article/<id>?page=2
    {
        hash: "article",
        target: "router-view",
        getTemplate: (target, idFromHash, commentPageFromHash, queryString) => {
            // idFromHash may be undefined when router calls without extra parts
            let id = idFromHash;
            if (!id) {
                const raw = window.location.hash || "";
                const m = raw.match(/#article\/([^?#/]+)/i);
                id = m ? m[1] : null;
            }
            const params = new URLSearchParams(queryString || window.location.hash.split('?')[1] || "");
            const returnPage = params.get("page") || 1;

            // comment page can come as the second path segment or as query param "cpage"
            let commentPage = 1;
            if (commentPageFromHash && String(commentPageFromHash).trim() !== "") {
                commentPage = parseInt(commentPageFromHash, 10) || 1;
            } else if (params.get("cpage")) {
                commentPage = parseInt(params.get("cpage"), 10) || 1;
            }
            if (!id) {
                document.getElementById(target).innerHTML = `<article class="article-card"><p style="color:red;">Neplatné ID.</p><p><a href="#articles?page=${returnPage}">← Späť na články</a></p></article>`;
                return;
            }
            displaySingleArticle(target, id, returnPage, commentPage);
        }
    },
    {
        hash: "addOpinion",
        target: "router-view",
        getTemplate: (target) => {
            document.getElementById(target).innerHTML = document.getElementById("template-addOpinion").innerHTML;
            const form = document.getElementById("feedback-form");
            if (form) form.onsubmit = processOpnFrmData;

            // --- ZMENA: Doplnenie údajov pre Názor ---
            const user = getCurrentUser();
            if (user) {
                const nameInput = document.getElementById("visitor-name");
                const emailInput = document.getElementById("visitor-email");
                if (nameInput) nameInput.value = user.name;
                if (emailInput && user.email) emailInput.value = user.email;
            }
            // -----------------------------------------
        }
    },
    {
        hash: "artEdit",
        target: "router-view",
        getTemplate: (target, idFromHash, queryString) => {
            const params = new URLSearchParams(queryString || window.location.hash.split('?')[1] || "");
            const returnPage = params.get("page") || 1;
            if (!idFromHash) {
                document.getElementById(target).innerHTML = `<article class="article-card"><p>Neplatné ID pre editáciu.</p><p><a href="#articles?page=${returnPage}">← Späť na články</a></p></article>`;
                return;
            }

            let id = String(idFromHash);
            let isBuiltin = false;

            if (id.startsWith("local-")) {
                id = id.replace("local-", "");
            }
            if (id.startsWith("builtin-")) {
                id = id.replace("builtin-", "");
                isBuiltin = true;
            }

            const handler = new ArticleFormsHandler();

            // 1. Спочатку локальна стаття
            const local = findLocalArticleById(id);
            if (local) {
                handler.renderEditForm(target, {
                    id: `local-${id}`,
                    title: local.title,
                    author: local.author,
                    content: local.content,
                    imageLink: local.imageLink,
                    tags: local.tags
                }, returnPage);
                return; // ← ВАЖЛИВО: виходимо
            }

            // 2. Потім builtin (твої 3 статті)
            const builtin = MY_ARTICLES.find(a => String(a.id) === String(id));
            if (builtin) {
                handler.renderEditForm(target, {
                    id: `builtin-${id}`,  // зберігаємо як локальний override
                    title: builtin.title,
                    author: builtin.author || "Andrii Rytskyi",
                    content: builtin.contentPreview || "",
                    imageLink: "",
                    tags: ""
                }, returnPage);
                return; // ← ВАЖЛИВО: виходимо, не йдемо до помилки
            }

            // Якщо нічого не знайшли
            document.getElementById(target).innerHTML = `<article class="article-card"><p style="color:red;">Článok na editáciu nenájdený.</p><p><a href="#articles?page=${returnPage}">← Späť na články</a></p></article>`;
        }
    },
    {
        hash: "artDelete",
        target: "router-view",
        getTemplate: (target, idFromHash, queryString) => {
            const params = new URLSearchParams(queryString || window.location.hash.split('?')[1] || "");
            const returnPage = params.get("page") || 1;
            if (!idFromHash) {
                document.getElementById(target).innerHTML = `<article class="article-card"><p>Neplatné ID.</p><p><a href="#articles?page=${returnPage}">← Späť na články</a></p></article>`;
                return;
            }
            // normalize id
            let id = String(idFromHash);
            if (id.startsWith("local-")) id = id.replace("local-", "");

            // Delete local if exists
            const localList = getLocalArticles();
            const idx = localList.findIndex(a => String(a.id) === String(id));
            if (idx !== -1) {
                if (confirm("Naozaj chcete vymazať tento lokálny článok?")) {
                    localList.splice(idx, 1);
                    saveLocalArticles(localList);
                    window.location.hash = `#articles?page=${returnPage}`;
                } else {
                    window.location.hash = `#article/local-${id}?page=${returnPage}`;
                }
                return;
            }

            // If not local, try server deletion
            if (confirm("Tento článok nie je lokálny. Pokračovať a pokúsiť sa vymazať na serveri?")) {
                fetch(`${urlBase}/article/${id}`, { method: "DELETE" })
                    .then(resp => {
                        if (!resp.ok) throw new Error("Server delete failed");
                        window.location.hash = `#articles?page=${returnPage}`;
                    })
                    .catch(err => {
                        alert("Vymazanie na serveri zlyhalo.");
                        window.location.hash = `#article/${id}?page=${returnPage}`;
                    });
            } else {
                window.location.hash = `#article/${id}?page=${returnPage}`;
            }
        }
    },
    {
        hash: "artInsert",
        target: "router-view",
        getTemplate: (target, ...rest) => {
            // rest may contain id parts; last arg is queryString in paramHashRouter
            const queryString = rest.length ? rest[rest.length - 1] : "";
            const params = new URLSearchParams(queryString || window.location.hash.split('?')[1] || "");
            const returnPage = params.get("page") || 1;
            const handler = new ArticleFormsHandler();
            handler.renderInsertForm(target, returnPage);
        }
    }
];

// --- Existing functions (opinions, loadArticles, displayArticlesCombined, escapeHtml, loadArticleById, displaySingleArticle) ---
function createHtml4opinions(targetElm) {
    let opinions = [];
    try {
        const raw = localStorage.getItem(FEEDBACK_KEY);
        if (raw) opinions = JSON.parse(raw);
    } catch (e) {
        console.error("Chyba pri čítaní feedbacku z localStorage:", e);
        opinions = [];
    }

    opinions.forEach(op => {
        // робимо захищене форматування дат
        try {
            op.createdDate = new Date(op.created).toLocaleDateString('sk-SK');
        } catch {
            op.createdDate = "Neuvedené";
        }
        if (!op.satisfactionText) {
            op.satisfactionText = {
                high: "Veľmi spokojný",
                medium: "Mierne spokojný",
                low: "Nie som spokojný"
            }[op.satisfaction] || "Neuvedené";
        }
        op.willReturnMessage = !!op.willReturn
            ? "Určite sa vrátim na túto stránku."
            : "Jedna návšteva mi stačila.";
    });

    const template = document.getElementById("template-opinions").innerHTML;
    document.getElementById(targetElm).innerHTML = Mustache.render(template, { opinions });
}


// Завантажуємо сторінку статей з сервера (XHR -> Promise)
// Try tag-filtered request first; if empty or failing, fallback to untagged request
function loadArticles(page = 1) {
    return new Promise((resolve, reject) => {
        const offset = (page - 1) * ARTICLES_PER_PAGE;
        const urlWithTag = `${urlBase}/article?max=${ARTICLES_PER_PAGE}&offset=${offset}&tag=${encodeURIComponent(SERVER_FILTER_TAG)}`;
        const urlNoTag = `${urlBase}/article?max=${ARTICLES_PER_PAGE}&offset=${offset}`;

        function buildResult(response, page) {
            const articles = response.articles || (Array.isArray(response) ? response : []);
            const total = response.meta && response.meta.totalCount
                ? response.meta.totalCount
                : (articles.length || 0);
            const totalPages = Math.max(1, Math.ceil(total / ARTICLES_PER_PAGE));
            return {
                articles: articles,
                page: page,
                totalPages: totalPages,
                hasPrev: page > 1,
                hasNext: page < totalPages
            };
        }

        function xhrGet(url) {
            return new Promise((res, rej) => {
                const xhr = new XMLHttpRequest();
                xhr.open("GET", url, true);
                xhr.onload = function () {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            const response = JSON.parse(xhr.responseText);
                            res(response);
                        } catch (e) {
                            rej("parse error");
                        }
                    } else {
                        rej(xhr.statusText || `HTTP ${xhr.status}`);
                    }
                };
                xhr.onerror = () => rej("Network error");
                xhr.send();
            });
        }

        // First try with hidden tag to prefer "our" articles on server
        xhrGet(urlWithTag)
            .then(response => {
                const articles = response.articles || (Array.isArray(response) ? response : []);
                if (articles.length > 0) {
                    resolve(buildResult(response, page));
                } else {
                    // empty result with tag -> fallback to untagged request
                    xhrGet(urlNoTag)
                        .then(resp2 => resolve(buildResult(resp2, page)))
                        .catch(() => {
                            // if fallback fails, resolve empty list (do not break SPA)
                            resolve({ articles: [], page: page, totalPages: 1, hasPrev: false, hasNext: false });
                        });
                }
            })
            .catch(() => {
                // initial tagged request failed -> try untagged as fallback
                xhrGet(urlNoTag)
                    .then(resp2 => resolve(buildResult(resp2, page)))
                    .catch(() => {
                        // final fallback: return empty page instead of rejecting
                        resolve({ articles: [], page: page, totalPages: 1, hasPrev: false, hasNext: false });
                    });
            });
    });
}

function displayArticlesCombined(targetElm) {
    const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
    let page = parseInt(params.get('page')) || 1;
    if (page < 1) page = 1;

    // Try to load server articles; if it fails, continue with empty server list
    loadArticles(page)
        .catch(err => {
            console.warn("loadArticles failed, falling back to local/builtin only:", err);
            return { articles: [], page: page, totalPages: 1, hasPrev: false, hasNext: false };
        })
        .then(data => {
            const template = document.getElementById("template-articles-paginated").innerHTML;

            let articlesToRender = [];

            // prepare local once so we can use it when filtering built-in and server articles
            let local = [];
            if (page === 1) {
                local = getLocalArticles();
                const localFormatted = local.map(art => ({
                    id: `local-${art.id}`,
                    title: art.title,
                    author: art.author || "Neznámy autor",
                    date: art.dateCreated ? new Date(art.dateCreated).toLocaleDateString('sk-SK') : "Neuvedené",
                    contentPreview: (art.content || "").slice(0, 150) + (art.content && art.content.length > 150 ? "..." : ""),
                    link: `#article/local-${art.id}?page=${page}`, // preview in SPA (local)
                    fullLink: `#article/local-${art.id}?page=${page}` // behave consistently for local items
                }));
                articlesToRender = [...localFormatted];
            }

            // compute id sets to avoid duplicates
            const localIds = new Set((local || []).map(a => String(a.id)));
            const serverIds = new Set((data.articles || []).map(a => String(a.id)));

            // built-in / instructor articles shown next (on page 1) but skip if local or server already provide same id
            if (page === 1) {
                const myArticlesFormatted = MY_ARTICLES
                    .filter(art => !localIds.has(String(art.id)) && !serverIds.has(String(art.id)))
                    .map(art => ({
                        id: `builtin-${art.id}`,
                        title: art.title,
                        author: art.author,
                        date: art.createdAt ? new Date(art.createdAt).toLocaleDateString('sk-SK') : "Neuvedené",
                        contentPreview: art.contentPreview || "",
                        link: `#article/${art.id}?page=${page}`, // preview in SPA (server/builtin route)
                        fullLink: `./article${art.id}.html` // static full HTML for built-in
                    }));
                articlesToRender = [...articlesToRender, ...myArticlesFormatted];
            }

            // server articles (may be empty if failed) - fetch full content individually (XHR)
            const serverArticlePromises = (data.articles || []).map(art => {
                return new Promise((resolve) => {
                    const xhr = new XMLHttpRequest();
                    xhr.open("GET", `${urlBase}/article/${art.id}`, true);

                    xhr.onload = function () {
                        if (xhr.status >= 200 && xhr.status < 300) {
                            try {
                                const fullArt = JSON.parse(xhr.responseText);
                                resolve({
                                    id: String(fullArt.id),
                                    title: fullArt.title || "Bez názvu",
                                    author: fullArt.author || "Neznámy autor",
                                    date: fullArt.dateCreated ? new Date(fullArt.dateCreated).toLocaleDateString("sk-SK") : "Neuvedené",
                                    content: fullArt.content || "",
                                    link: `#article/${fullArt.id}?page=${data.page}`, // server preview
                                    fullLink: `#article/${fullArt.id}?page=${data.page}` // open in SPA (server)
                                });
                            } catch {
                                resolve(null);
                            }
                        } else {
                            resolve(null);
                        }
                    };

                    xhr.onerror = () => resolve(null);
                    xhr.send();
                });
            });

            // wait for all server article detail fetches then render once
            Promise.all(serverArticlePromises).then(fullServerArticles => {
                // filter out any nulls and also ensure no server items duplicate local (already considered in serverIds)
                const serverItems = fullServerArticles.filter(a => a !== null && !localIds.has(String(a.id)));
                articlesToRender = [
                    ...articlesToRender,
                    ...serverItems
                ];

                const html = Mustache.render(template, {
                    articles: articlesToRender,
                    pagination: {
                        current: data.page,
                        prevPage: data.page - 1,
                        nextPage: data.page + 1,
                        hasPrev: data.hasPrev,
                        hasNext: data.hasNext
                    }
                });

                document.getElementById(targetElm).innerHTML = html;
            });
        })
        .catch(err => {
            // should not happen, but display fallback message
            document.getElementById(targetElm).innerHTML = `
                <article><p style="color:red; text-align:center;">
                    Neočakvaná chyba pri zobrazovaní článkov.
                </p></article>`;
            console.error("displayArticlesCombined fatal:", err);
        });
}

async function loadArticleById(id) {
    if (!id) throw new Error("Neplatné id");

    // If id explicitly references a local article -> return local only
    let idStr = String(id);
    if (idStr.startsWith("local-")) {
        const normalized = idStr.replace("local-", "");
        const local = findLocalArticleById(normalized);
        if (local) {
            return {
                id: `local-${local.id}`,
                title: local.title || "Bez názvu",
                author: local.author || "Neznámy autor",
                dateCreated: local.dateCreated ? new Date(local.dateCreated).toLocaleDateString('sk-SK') : "Neuvedené",
                content: local.content || "",
                imageLink: local.imageLink || null
            };
        }
        throw new Error("Lokálny článok neexistuje");
    }

    // Otherwise treat requested id as server/builtin: try server first (no local override)
    try {
        const resp = await fetch(`${urlBase}/article/${idStr}`);
        if (resp.ok) {
            const art = await resp.json();
            return {
                id: art.id,
                title: art.title || "Bez názvu",
                author: art.author || "Neznámy autor",
                dateCreated: art.dateCreated ? new Date(art.dateCreated).toLocaleDateString('sk-SK') : "Neuvedené",
                content: art.content || "",
                imageLink: art.imageLink || null
            };
        }
        // if server returns 404 or other non-ok, fall through to builtin check
    } catch (err) {
        // network / fetch error -> will attempt builtin fallback
    }

    // Built-in fallback (only if server didn't provide)
    const built = MY_ARTICLES.find(a => String(a.id) === String(idStr));
    if (built) {
        return {
            id: `builtin-${built.id}`,
            title: built.title,
            author: built.author,
            dateCreated: built.createdAt ? new Date(built.createdAt).toLocaleDateString('sk-SK') : "Neuvedené",
            content: built.contentPreview || "",
            imageLink: built.imageLink || null
        };
    }

    throw new Error("Článok neexistuje");
}

const COMMENTS_KEY = "myArticleComments"; // local fallback for comments (map articleKey -> array of comments)

// --- comments storage helpers ---
function getLocalCommentsMap() {
    try {
        const raw = localStorage.getItem(COMMENTS_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch (e) {
        console.error("Invalid local comments:", e);
        return {};
    }
}
function saveLocalCommentsMap(map) {
    try {
        localStorage.setItem(COMMENTS_KEY, JSON.stringify(map));
    } catch (e) {
        console.error("Unable to save comments:", e);
    }
}

// Normalize id for comments key: keep "local-<id>" or "builtin-<id>" or numeric string
function commentsKeyForId(idRaw) {
    if (!idRaw) return String(idRaw);
    let s = String(idRaw);
    if (s.startsWith("local-")) return s;            // local specific
    if (s.startsWith("builtin-")) return s;          // builtin fallback
    // if art had been returned as 'local-123' earlier, already handled above
    // otherwise assume numeric/server id
    return s;
}

/**
 * Get comments for an article with paging.
 * Returns Promise resolving { comments: [...], total: N }
 * page is 1-based, pageSize is fixed to 10 here.
 */
function getComments(articleId, page = 1) {
    const pageSize = 10;
    const key = commentsKeyForId(articleId);
    // numeric server id => try server with max & offset
    if (/^\d+$/.test(String(articleId))) {
        const offset = (Math.max(1, parseInt(page, 10)) - 1) * pageSize;
        const url = `${urlBase}/article/${articleId}/comment?max=${pageSize}&offset=${offset}`;
        return fetch(url)
            .then(resp => {
                if (!resp.ok) throw new Error("server no comments");
                return resp.json();
            })
            .then(json => {
                // support possible response shapes
                if (Array.isArray(json)) {
                    const total = json.length; // server returned only this page; total unknown -> assume length
                    return { comments: json.slice(0, pageSize), total };
                }
                if (json.comments && Array.isArray(json.comments)) {
                    const total = (json.meta && json.meta.totalCount) ? json.meta.totalCount : json.comments.length;
                    return { comments: json.comments.slice(0, pageSize), total };
                }
                // fallback: empty
                return { comments: [], total: 0 };
            })
            .catch(() => {
                // fallback to localStorage for this numeric id
                const map = getLocalCommentsMap();
                const all = map[key] || [];
                const total = all.length;
                const start = (Math.max(1, parseInt(page, 10)) - 1) * pageSize;
                const slice = all.slice(start, start + pageSize);
                return { comments: slice, total };
            });
    } else {
        // local or builtin: read from localStorage and page locally
        const map = getLocalCommentsMap();
        const all = map[key] || [];
        const total = all.length;
        const start = (Math.max(1, parseInt(page, 10)) - 1) * pageSize;
        const slice = all.slice(start, start + pageSize);
        return Promise.resolve({ comments: slice, total });
    }
}

/**
 * Add comment (keeps previous behavior, but returns a Promise).
 * After success/fallback the caller should re-render comments for the same page.
 */
function addComment(articleId, commentObj) {
    const key = commentsKeyForId(articleId);
    if (/^\d+$/.test(String(articleId))) {
        const url = `${urlBase}/article/${articleId}/comment`;
        return fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(commentObj)
        })
            .then(resp => {
                if (!resp.ok) throw new Error("Server rejected comment");
                return resp.json();
            })
            .catch(() => {
                // fallback: save locally
                const map = getLocalCommentsMap();
                map[key] = map[key] || [];
                map[key].unshift(commentObj);
                saveLocalCommentsMap(map);
                return Promise.resolve(commentObj);
            });
    } else {
        const map = getLocalCommentsMap();
        map[key] = map[key] || [];
        map[key].unshift(commentObj);
        saveLocalCommentsMap(map);
        return Promise.resolve(commentObj);
    }
}

/**
 * Render comments with pagination controls (10 per page).
 * containerEl: DOM node containing article template
 * articleId: id returned by loadArticleById (can be 'local-xxx', 'builtin-3' or numeric)
 * returnPage: articles page for Back link
 * commentPage: current comments page (1-based)
 */
function renderComments(containerEl, articleId, returnPage = 1, commentPage = 1) {
    const commentsListEl = containerEl.querySelector("#commentsList");
    const addBtn = containerEl.querySelector("#btnAddComment");
    const formEl = containerEl.querySelector("#commentForm");
    const cancelBtn = containerEl.querySelector("#btnCancelComment");

    // Show loading
    if (commentsListEl) commentsListEl.innerHTML = `<p>Načítavam komentáre…</p>`;

    getComments(articleId, commentPage).then(result => {
        const comments = result.comments || [];
        const total = Number(result.total) || 0;
        const pageSize = 10;
        const totalPages = Math.max(1, Math.ceil(total / pageSize));

        if (!comments || comments.length === 0) {
            if (commentsListEl) commentsListEl.innerHTML = `<p>Zatiaľ žiadne komentáre. Buďte prvý, kto napíše komentár.</p>`;
        } else {
            const html = comments.map(c => {
                const when = c.created ? (new Date(c.created)).toLocaleString('sk-SK') : "Neuvedené";
                const name = escapeHtml(c.name || "Anonym");
                const emailPart = c.email ? ` <small>&lt;${escapeHtml(c.email)}&gt;</small>` : "";
                const text = c.text ? c.text : "";
                return `<div class="comment-item" style="border-bottom:1px solid #ddd; padding:0.5em 0;">
                            <p><strong>${name}</strong>${emailPart} <span style="color:#666; font-size:0.9em;">(${when})</span></p>
                            <div>${text}</div>
                        </div>`;
            }).join("");
            if (commentsListEl) commentsListEl.innerHTML = html;
        }

        // pager UI
        const pagerHtml = [];
        if (totalPages > 1) {
            const prevPage = Math.max(1, commentPage - 1);
            const nextPage = Math.min(totalPages, commentPage + 1);
            if (commentPage > 1) {
                pagerHtml.push(`<a href="#article/${articleId}/${prevPage}?page=${returnPage}" class="btn">← Predchádzajúce</a>`);
            } else {
                pagerHtml.push(`<span class="btn btn-disabled">← Predchádzajúce</span>`);
            }
            pagerHtml.push(`<span class="page-info">Strana ${commentPage} / ${totalPages}</span>`);
            if (commentPage < totalPages) {
                pagerHtml.push(`<a href="#article/${articleId}/${nextPage}?page=${returnPage}" class="btn">Nasledujúca →</a>`);
            } else {
                pagerHtml.push(`<span class="btn btn-disabled">Nasledujúca →</span>`);
            }
        }
        const controlsContainer = containerEl.querySelector(".comments-controls");
        if (controlsContainer) {
            // append pager after Add Comment button
            let pagerWrap = containerEl.querySelector(".comments-pager");
            if (!pagerWrap) {
                pagerWrap = document.createElement("div");
                pagerWrap.className = "comments-pager";
                pagerWrap.style.marginTop = "0.5em";
                controlsContainer.appendChild(pagerWrap);
            }
            pagerWrap.innerHTML = pagerHtml.join(" ");
        }
    }).catch(() => {
        if (commentsListEl) commentsListEl.innerHTML = `<p>Chyba pri načítaní komentárov.</p>`;
    });

    // Add comment button behavior
    if (addBtn) {
        addBtn.onclick = () => {
            if (formEl) {
                formEl.style.display = "block";

                // --- ZMENA: Predvyplnenie mena a emailu pre komentár ---
                const user = getCurrentUser();
                if (user) {
                    const nameIn = containerEl.querySelector("#commentName");
                    const emailIn = containerEl.querySelector("#commentEmail");
                    if (nameIn && !nameIn.value) nameIn.value = user.name;
                    if (emailIn && !emailIn.value && user.email) emailIn.value = user.email;
                    // Voliteľné: nastaviť polia ako read-only, ak nechcete aby ich menili
                    // if (nameIn) nameIn.readOnly = true;
                }
                // -------------------------------------------------------
            }
            addBtn.style.display = "none";
        };
    }
    if (cancelBtn) {
        cancelBtn.onclick = () => {
            if (formEl) formEl.style.display = "none";
            if (addBtn) addBtn.style.display = "inline-block";
            const nameIn = containerEl.querySelector("#commentName");
            const emailIn = containerEl.querySelector("#commentEmail");
            const textIn = containerEl.querySelector("#commentText");
            if (nameIn) nameIn.value = "";
            if (emailIn) emailIn.value = "";
            if (textIn) textIn.value = "";
        };
    }

    if (formEl) {
        formEl.onsubmit = (ev) => {
            ev.preventDefault();
            const nameIn = containerEl.querySelector("#commentName");
            const emailIn = containerEl.querySelector("#commentEmail");
            const textIn = containerEl.querySelector("#commentText");
            const name = nameIn?.value.trim() || "Anonym";
            const email = emailIn?.value.trim() || null;
            const text = textIn?.value.trim() || "";
            if (!text) {
                alert("Komentár nemôže byť prázdny.");
                return;
            }
            const commentObj = {
                name, email, text,
                created: new Date().toISOString()
            };
            const submitBt = formEl.querySelector('button[type="submit"]');
            if (submitBt) submitBt.disabled = true;
            addComment(articleId, commentObj)
                .then(() => {
                    if (nameIn) nameIn.value = "";
                    if (emailIn) emailIn.value = "";
                    if (textIn) textIn.value = "";
                    if (formEl) formEl.style.display = "none";
                    if (addBtn) addBtn.style.display = "inline-block";
                    if (submitBt) submitBt.disabled = false;
                    // After adding comment re-render comments for the same page.
                    renderComments(containerEl, articleId, returnPage, commentPage);
                })
                .catch(() => {
                    if (submitBt) submitBt.disabled = false;
                    alert("Chyba pri ukladaní komentára.");
                });
        };
    }
}

// --- integrate comments into article display ---
// In displaySingleArticle after rendering the article template, call renderComments(...)
function displaySingleArticle(targetElm, idRaw, returnPage = 1, commentPage = 1) {
    const container = document.getElementById(targetElm);
    if (!container) return;
    container.innerHTML = `<article class="article-card"><p>Načítavam článok…</p></article>`;

    loadArticleById(idRaw)
        .then(art => {
            const artForTmpl = {
                title: art.title,
                author: art.author,
                dateCreated: art.dateCreated || art.date || "",
                content: art.content || "",
                imageLink: art.imageLink || null,
                backLink: `#articles?page=${returnPage}`,
                editLink: `#artEdit/${art.id}?page=${returnPage}`,
                deleteLink: `#artDelete/${art.id}?page=${returnPage}`
            };
            container.innerHTML = Mustache.render(document.getElementById("template-article").innerHTML, artForTmpl);

            // after article rendered, load and render comments (pass commentPage)
            const articleIdForComments = (art.id != null) ? String(art.id) : String(idRaw);
            try {
                renderComments(container, articleIdForComments, returnPage, commentPage);
            } catch (e) {
                console.error("renderComments failed:", e);
            }
        })
        .catch(err => {
            container.innerHTML = `
        <article class="article-card">
          <p style="color:red;">Chyba: ${escapeHtml(String(err))}</p>
          <p><a href="#articles?page=${returnPage}">← Späť na články</a></p>
        </article>
      `;
        });
}

function escapeHtml(str) {
    if (!str && str !== 0) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

