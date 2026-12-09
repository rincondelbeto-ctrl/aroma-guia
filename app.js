(function () {
  "use strict";

  const searchInput = document.getElementById("search");
  const clearBtn = document.getElementById("clear");
  const resultsEl = document.getElementById("results");
  const statusEl = document.getElementById("status");
  const emptyEl = document.getElementById("empty");
  const landingEl = document.getElementById("landing");
  const tplCondicion = document.getElementById("tpl-condicion");
  const tplAceite = document.getElementById("tpl-aceite");

  let DATA = { aceites: [], fichas: [] };

  // Roll-on / bruma del catálogo Évoque. "aceites" usa los nombres de data.json.
  const EVOQUE = [
    { nombre: "Alivio Puro", beneficio: "Alivia dolores de cabeza.", composicion: "Menta e Incienso.", aplicacion: "Frente, sienes y parte posterior del cuello.", aceites: ["Menta", "Incienso"] },
    { nombre: "Aire Nuevo", beneficio: "Ánimo positivo.", composicion: "Bergamota, Naranja y Menta.", aplicacion: "Frente, sienes y parte posterior del cuello.", aceites: ["Bergamota", "Naranja silvestre", "Menta"] },
    { nombre: "Pausa", beneficio: "Relajación.", composicion: "Lavanda, Naranja, Bergamota e Incienso.", aplicacion: "Frente, sienes y parte posterior del cuello.", aceites: ["Lavanda", "Naranja silvestre", "Bergamota", "Incienso"] },
    { nombre: "Mente clara", beneficio: "Activa la mente, para concentración y enfoque.", composicion: "Romero, Bergamota, Menta y Mandarina.", aplicacion: "Frente, sienes y parte posterior del cuello.", aceites: ["Romero", "Bergamota", "Menta", "Mandarina"] },
    { nombre: "Equilibrio", beneficio: "Equilibrio emocional.", composicion: "Mandarina, Geranio e Ylang.", aplicacion: "Planta de pies, pecho o muñecas.", aceites: ["Mandarina", "Geranio", "Ylang Ylang"] },
    { nombre: "Respira", beneficio: "Descongestionante.", composicion: "Eucalipto, Menta y Limón.", aplicacion: "Planta de pies, pecho o tabique nasal.", aceites: ["Eucalipto", "Menta", "Limón"] },
    { nombre: "Buenas Noches", beneficio: "Para un sueño profundo.", composicion: "Lavanda.", aplicacion: "Planta de pies o muñecas.", aceites: ["Lavanda"] },
    { nombre: "Dulce Calma", beneficio: "Ayuda a bajar la ansiedad.", composicion: "Lavanda y Naranja.", aplicacion: "Frotar en manos y oler, o frotar en la nuca.", aceites: ["Lavanda", "Naranja silvestre"] },
    { nombre: "Balance", beneficio: "Balance emocional.", composicion: "Abeto negro, Manzanilla, Incienso y Flor de Osmanto.", aplicacion: "Muñecas, cuello o planta del pie.", aceites: ["Manzanilla romana", "Incienso"] },
  ];
  // Búsquedas que muestran un roll-on recomendado (sin tildes).
  const RECOMENDADOS = {
    "Dulce Calma": ["ansiedad", "ansioso", "ansiosa", "calma"],
    "Pausa": ["relajacion", "relajarse", "relajar", "estres", "calma"],
    "Buenas Noches": ["insomnio", "dormir", "sueno", "calma"],
    "Aire Nuevo": ["animo", "energia"],
    "Mente clara": ["concentracion", "enfoque", "foco"],
    "Equilibrio": ["equilibrio emocional"],
    "Balance": ["equilibrio emocional", "balance emocional"],
    "Respira": ["congestion", "congestion nasal", "descongestionante", "respirar", "nariz tapada"],
    "Alivio Puro": ["dolor de cabeza", "cefalea"],
  };

  function esRecomendado(nombre, q) {
    return RECOMENDADOS[nombre].some(
      (clave) => clave.startsWith(q) && q.length >= Math.min(clave.length, clave.includes(" ") ? 10 : 4)
    );
  }

  const USO_RESPONSABLE = "Uso externo. Evita ojos y mucosas. No aplicar sobre piel irritada. Mantener fuera del alcance de los niños. Ante embarazo, lactancia o condiciones de salud, consulta a un profesional.";

  function normalize(s) {
    return (s || "")
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
  }

  function loadData() {
    return fetch("data.json")
      .then((r) => r.json())
      .then((json) => {
        DATA = json;
        DATA._aceitesNorm = DATA.aceites.map((a) => ({
          item: a,
          nombreN: normalize(a.nombre),
          usosN: normalize(a.usos),
        }));
        DATA._fichasNorm = DATA.fichas.map((f) => ({
          item: f,
          condicionN: normalize(f.condicion),
          productosN: normalize(f.productos.join(" ")),
          contextoN: normalize(f.contextoClinico || ""),
        }));
      });
  }

  function scoreMatch(norm, q) {
    if (norm === q) return 0;
    if (norm.startsWith(q)) return 1;
    if (norm.includes(q)) return 2;
    return null;
  }

  function search(rawQuery) {
    const q = normalize(rawQuery.trim());
    if (q.length < 2) return { condiciones: [], aceites: [] };

    const condMatches = [];
    for (const f of DATA._fichasNorm) {
      let s = scoreMatch(f.condicionN, q);
      if (s === null && f.productosN.includes(q)) s = 3;
      if (s === null && f.contextoN.includes(q)) s = 4;
      if (s !== null) condMatches.push({ item: f.item, score: s });
    }

    const aceiteMatches = [];
    for (const a of DATA._aceitesNorm) {
      let s = scoreMatch(a.nombreN, q);
      if (s === null && a.usosN.includes(q)) s = 3;
      if (s !== null) aceiteMatches.push({ item: a.item, score: s });
    }

    const byScoreThenName = (key) => (x, y) =>
      x.score - y.score || x.item[key].localeCompare(y.item[key], "es");

    condMatches.sort(byScoreThenName("condicion"));
    aceiteMatches.sort(byScoreThenName("nombre"));

    return {
      condiciones: condMatches.map((m) => m.item),
      aceites: aceiteMatches.map((m) => m.item),
    };
  }

  function renderCondicion(f) {
    const node = tplCondicion.content.cloneNode(true);
    node.querySelector(".card-title").textContent = f.condicion;
    node.querySelector(".productos").textContent = f.productos.join(", ");
    node.querySelector(".aplicacion").textContent = f.aplicacion;
    const warnEl = node.querySelector(".advertencia");
    if (f.advertencia) {
      warnEl.textContent = f.advertencia;
      warnEl.hidden = false;
    }
    if (f.contextoClinico) {
      node.querySelector(".contexto-clinico").hidden = false;
      node.querySelector(".contexto-texto").textContent = f.contextoClinico;
    }
    return node;
  }

  function addParrafo(card, clase, texto) {
    const p = document.createElement("p");
    p.className = clase;
    p.textContent = texto;
    card.appendChild(p);
  }

  function renderEvoque(e, recomendado) {
    const card = document.createElement("article");
    card.className = "card card-evoque";
    const titulo = document.createElement("h2");
    titulo.className = "card-title";
    titulo.textContent = `${e.nombre} · Évoque`;
    card.appendChild(titulo);
    if (recomendado) addParrafo(card, "label", "Recomendado para tu búsqueda");
    addParrafo(card, "usos", e.beneficio);
    addParrafo(card, "label", "Composición");
    addParrafo(card, "usos", e.composicion);
    addParrafo(card, "label", "Aplicación");
    addParrafo(card, "aplicacion", e.aplicacion);
    addParrafo(card, "advertencia", USO_RESPONSABLE);
    return card;
  }

  function renderAceite(a) {
    const node = tplAceite.content.cloneNode(true);
    node.querySelector(".card-title").textContent = a.nombre;
    node.querySelector(".usos").textContent = a.usos;
    const nombres = EVOQUE.filter((e) => e.aceites.includes(a.nombre)).map((e) => e.nombre);
    if (nombres.length) {
      const card = node.querySelector(".card");
      addParrafo(card, "label", "En nuestros roll-on Évoque");
      addParrafo(card, "usos evoque-nombres", nombres.join(", "));
    }
    return node;
  }

  function render(query) {
    resultsEl.innerHTML = "";
    const q = query.trim();

    if (q.length === 0) {
      landingEl.hidden = false;
      emptyEl.hidden = true;
      statusEl.textContent = "";
      return;
    }

    landingEl.hidden = true;

    if (q.length < 2) {
      emptyEl.hidden = true;
      statusEl.textContent = "Sigue escribiendo…";
      return;
    }

    const { condiciones, aceites } = search(q);
    const qn = normalize(q);
    const evoque = EVOQUE.filter((e) => normalize(e.nombre).startsWith(qn) || esRecomendado(e.nombre, qn));
    const total = condiciones.length + aceites.length + evoque.length;

    if (total === 0) {
      emptyEl.hidden = false;
      statusEl.textContent = "";
      return;
    }

    emptyEl.hidden = true;
    statusEl.textContent =
      `${total} resultado${total === 1 ? "" : "s"}` +
      (condiciones.length ? ` · ${condiciones.length} ficha(s)` : "") +
      (aceites.length ? ` · ${aceites.length} aceite(s)` : "") +
      (evoque.length ? ` · ${evoque.length} roll-on Évoque` : "");

    const frag = document.createDocumentFragment();
    // Si se busca un aceite por su nombre, su ficha va primero.
    const porNombre = (a) => normalize(a.nombre).startsWith(qn);
    for (const e of evoque) frag.appendChild(renderEvoque(e, esRecomendado(e.nombre, qn)));
    for (const a of aceites.filter(porNombre)) frag.appendChild(renderAceite(a));
    for (const f of condiciones) frag.appendChild(renderCondicion(f));
    for (const a of aceites.filter((x) => !porNombre(x))) frag.appendChild(renderAceite(a));
    resultsEl.appendChild(frag);
  }

  searchInput.addEventListener("input", () => {
    clearBtn.hidden = searchInput.value.length === 0;
    render(searchInput.value);
  });

  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearBtn.hidden = true;
    searchInput.focus();
    render("");
  });

  loadData()
    .then(() => {
      statusEl.textContent = "";
      render(searchInput.value);
    })
    .catch(() => {
      statusEl.textContent = "No se pudo cargar la base de datos.";
    });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("service-worker.js").catch(() => {});
    });
  }
})();
