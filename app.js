const API = "https://swapi.dev/api/people/";
const TOKEN_ADMIN = "1234567";

let personajes = JSON.parse(localStorage.getItem("personajes")) || [];
let comentarios = JSON.parse(localStorage.getItem("comentarios")) || [];
let favoritos = JSON.parse(localStorage.getItem("favoritos")) || [];
let modalCrud, modalWiki;

function verSesion() {
  return JSON.parse(sessionStorage.getItem("sesion"));
}

function esAdmin() {
  const s = verSesion();
  return Boolean(s && s.rol === "admin" && s.token === TOKEN_ADMIN);
}

function login(e) {
  e.preventDefault();
  const usuario = document.getElementById("usernameInput").value.trim();
  const rol = document.getElementById("roleSelect").value;
  const token = document.getElementById("adminTokenInput").value;
  const error = document.getElementById("loginError");

  error.classList.add("d-none");
  if (!usuario) {
    error.textContent = "Escribe un usuario.";
    return error.classList.remove("d-none");
  }
  if (rol === "admin" && token !== TOKEN_ADMIN) {
    error.textContent = "Token incorrecto (usa 1234567).";
    return error.classList.remove("d-none");
  }

  sessionStorage.setItem("sesion", JSON.stringify({ usuario, rol, token }));
  document.getElementById("loginForm").reset();
  document.getElementById("tokenGroup").classList.add("d-none");
  actualizarVista();
}

function logout() {
  sessionStorage.removeItem("sesion");
  actualizarVista();
}

function actualizarVista() {
  const s = verSesion();
  const loginSec = document.getElementById("loginSection");
  const appSec = document.getElementById("appSection");

  if (loginSec) loginSec.classList.toggle("d-none", Boolean(s));
  if (appSec) appSec.classList.toggle("d-none", !s);

  document.getElementById("sessionBar").innerHTML = s
    ? `<span>Hola, <b style="color:#ffe81f">${s.usuario}</b></span> <button class="btn btn-outline-warning btn-sm" onclick="logout()">Salir</button>`
    : `<span class="badge bg-secondary">Sin sesión</span>`;

  if (!s) return;

  const admin = esAdmin();
  document.getElementById("openCreateModalBtn").classList.toggle("d-none", !admin);
  document.getElementById("commentForm").classList.toggle("d-none", admin);

  if (personajes.length === 0) cargarSWAPI(false);
  else pintarPersonajes();

  pintarComentarios();
}

function normalizarFotoAkabab(url) {
  if (!url || typeof url !== "string") return "";
  const limpia = url.trim();
  if (limpia.startsWith("http://") || limpia.startsWith("https://")) return limpia;
  if (limpia.startsWith("/")) {
    return "https://akabab.github.io/starwars-api" + limpia;
  }
  return "https://akabab.github.io/starwars-api/" + limpia;
}

async function cargarSWAPI(forzar) {
  if (personajes.length > 0 && !forzar) return pintarPersonajes();
  document.getElementById("loadingSpinner").classList.remove("d-none");

  try {
    let url = API;
    let todosApi = [];
    let mapaImagenes = {};

    try {
      const resImg = await fetch("https://akabab.github.io/starwars-api/api/all.json");
      if (resImg.ok) {
        const listaImg = await resImg.json();
        for (const item of listaImg) {
          const imgNorm = normalizarFotoAkabab(item.image);
          if (item.id && imgNorm) mapaImagenes[String(item.id)] = imgNorm;
          if (item.name && imgNorm) mapaImagenes[item.name.toLowerCase()] = imgNorm;
        }
      }
    } catch {
      // Si falla el catálogo de imágenes, se usará el respaldo SVG
    }

    while (url) {
      const res = await fetch(url);
      const data = await res.json();

      const paginaLista = data.results.map((p) => {
        const idNum = p.url.match(/\/people\/(\d+)\//)?.[1] || "";
        const fotoApi = mapaImagenes[idNum] || mapaImagenes[p.name.toLowerCase()] || "";
        return {
          id: "api-" + idNum,
          idNum,
          nombre: p.name,
          altura: p.height,
          peso: p.mass,
          genero: p.gender,
          nacimiento: p.birth_year,
          peliculas: p.films || [],
          fotoUrl: fotoApi,
          local: false
        };
      });

      todosApi = [...todosApi, ...paginaLista];
      url = data.next;
    }

    const locales = personajes.filter((p) => p.local);
    personajes = [...locales, ...todosApi];
    localStorage.setItem("personajes", JSON.stringify(personajes));
    pintarPersonajes();
  } catch {
    alert("No se pudo cargar toda la API.");
  } finally {
    document.getElementById("loadingSpinner").classList.add("d-none");
  }
}

function imagenSvgPersonaje(p) {
  const seguroNombre = String(p.nombre || "Personaje")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const seguroSub = String(p.nacimiento || "SWAPI")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#111622"/>
          <stop offset="100%" stop-color="#1c2333"/>
        </linearGradient>
      </defs>
      <rect width="600" height="360" fill="url(#bg)"/>
      <circle cx="300" cy="145" r="56" fill="none" stroke="#ffe81f" stroke-opacity="0.35" stroke-width="3"/>
      <polygon points="300,98 338,168 262,168" fill="none" stroke="#ffe81f" stroke-opacity="0.65" stroke-width="2.5"/>
      <text x="300" y="245" text-anchor="middle" fill="#ffe81f" font-family="Arial, sans-serif" font-size="28" font-weight="bold">${seguroNombre}</text>
      <text x="300" y="278" text-anchor="middle" fill="#9aa5b4" font-family="Arial, sans-serif" font-size="16">ARCHIVO GALÁCTICO • ${seguroSub}</text>
    </svg>
  `.trim();

  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

function obtenerUrlImagenReal(p) {
  if (p.fotoUrl && p.fotoUrl.trim()) return normalizarFotoAkabab(p.fotoUrl.trim());
  return imagenSvgPersonaje(p);
}

function esFavorito(id) {
  return favoritos.includes(id);
}

function toggleFavorito(id) {
  if (esAdmin()) return;
  if (esFavorito(id)) {
    favoritos = favoritos.filter((x) => x !== id);
  } else {
    favoritos.push(id);
  }
  localStorage.setItem("favoritos", JSON.stringify(favoritos));
  pintarPersonajes();
}

function pintarPersonajes() {
  const buscar = document.getElementById("searchInput").value.toLowerCase();
  const genero = document.getElementById("genderFilter").value;
  const admin = esAdmin();

  const lista = personajes.filter((p) =>
    p.nombre.toLowerCase().includes(buscar) && (genero === "all" || p.genero === genero)
  );

  document.getElementById("charactersGrid").innerHTML = lista.map((p) => {
    const fav = esFavorito(p.id);
    const corazon = fav ? "❤️" : "🤍";
    const imgSrc = obtenerUrlImagenReal(p);
    const fallbackSrc = imagenSvgPersonaje(p);

    const botones = admin
      ? `<button class="btn btn-sm btn-outline-warning me-1" onclick="editar('${p.id}')">Editar</button>
         <button class="btn btn-sm btn-outline-danger" onclick="eliminar('${p.id}')">Eliminar</button>`
      : `<div class="d-flex gap-2">
           <button class="btn btn-sm btn-outline-warning flex-grow-1" onclick="verWiki('${p.id}')">Ver Wiki</button>
           <button class="btn btn-sm btn-sw-yellow" onclick="toggleFavorito('${p.id}')">${corazon} Favorito</button>
         </div>`;

    return `
      <div class="col-sm-6 col-lg-4">
        <div class="card card-character h-100">
          <img
            src="${imgSrc}"
            alt="${p.nombre}"
            class="card-img-top"
            style="height:220px;object-fit:cover;object-position:top"
            onerror="this.onerror=null; this.src='${fallbackSrc}';"
          >
          <div class="card-body d-flex flex-column">
            <div class="d-flex justify-content-between align-items-start">
              <h2 class="h5 mb-1" style="color:#ffe81f">${p.nombre}</h2>
              ${!admin ? `<span class="fs-5">${corazon}</span>` : ""}
            </div>
            <p class="small text-muted mb-auto">Altura: ${p.altura} cm | Peso: ${p.peso} kg<br>Género: ${p.genero} | Nac.: ${p.nacimiento}</p>
            <div class="mt-3">${botones}</div>
          </div>
        </div>
      </div>`;
  }).join("");
}

async function verWiki(id) {
  const p = personajes.find((x) => x.id === id);
  if (!p || !modalWiki) return;

  const imgSrc = obtenerUrlImagenReal(p);
  const fallbackSrc = imagenSvgPersonaje(p);

  document.getElementById("wikiModalTitle").textContent = `Archivo Wiki: ${p.nombre}`;
  document.getElementById("wikiModalBody").innerHTML = `
    <img
      src="${imgSrc}"
      alt="${p.nombre}"
      class="img-fluid rounded mb-3"
      style="max-height:220px;width:100%;object-fit:cover;object-position:top"
      onerror="this.onerror=null; this.src='${fallbackSrc}';"
    >
    <p><b>Nombre:</b> ${p.nombre} ${esFavorito(p.id) ? "❤️" : ""}</p>
    <p><b>Año de nacimiento:</b> ${p.nacimiento} | <b>Género:</b> ${p.genero}</p>
    <p><b>Estatura:</b> ${p.altura} cm | <b>Masa:</b> ${p.peso} kg</p>
    <p class="mb-1"><b>Apariciones en películas (SWAPI):</b></p>
    <ul id="wikiFilmsList" class="mb-0"><li class="text-muted">Cargando películas...</li></ul>
  `;
  modalWiki.show();

  let titulos = [];
  if (p.peliculas && p.peliculas.length > 0) {
    for (const urlFilm of p.peliculas) {
      try {
        const r = await fetch(urlFilm);
        const d = await r.json();
        titulos.push(d.title);
      } catch {
        titulos.push("Episodio SWAPI");
      }
    }
  }

  const listaFilms = document.getElementById("wikiFilmsList");
  if (listaFilms) {
    listaFilms.innerHTML = titulos.length
      ? titulos.map((t) => `<li>${t}</li>`).join("")
      : "<li>Registro local sin películas en SWAPI</li>";
  }
}

function abrirCrear() {
  if (!esAdmin()) return;
  document.getElementById("crudModalLabel").textContent = "Nuevo Personaje";
  document.getElementById("editIdInput").value = "";
  document.getElementById("crudForm").reset();
}

function editar(id) {
  if (!esAdmin()) return;
  const p = personajes.find((x) => x.id === id);
  if (!p) return;
  document.getElementById("crudModalLabel").textContent = "Editar Personaje";
  document.getElementById("editIdInput").value = p.id;
  document.getElementById("charNameInput").value = p.nombre;
  document.getElementById("charHeightInput").value = p.altura;
  document.getElementById("charMassInput").value = p.peso;
  document.getElementById("charGenderInput").value = p.genero;
  document.getElementById("charBirthInput").value = p.nacimiento;
  document.getElementById("charImageInput").value = p.fotoUrl || "";
  modalCrud.show();
}

function guardarCrud(e) {
  e.preventDefault();
  if (!esAdmin()) return;

  const id = document.getElementById("editIdInput").value;
  const datos = {
    nombre: document.getElementById("charNameInput").value.trim(),
    altura: document.getElementById("charHeightInput").value.trim(),
    peso: document.getElementById("charMassInput").value.trim(),
    genero: document.getElementById("charGenderInput").value.trim(),
    nacimiento: document.getElementById("charBirthInput").value.trim(),
    fotoUrl: document.getElementById("charImageInput").value.trim()
  };

  if (id) {
    personajes = personajes.map((p) => (p.id === id ? { ...p, ...datos } : p));
  } else {
    personajes.unshift({ id: "loc-" + Date.now(), ...datos, local: true });
  }

  localStorage.setItem("personajes", JSON.stringify(personajes));
  pintarPersonajes();
  modalCrud.hide();
}

function eliminar(id) {
  if (!esAdmin()) return;
  personajes = personajes.filter((p) => p.id !== id);
  localStorage.setItem("personajes", JSON.stringify(personajes));
  pintarPersonajes();
}

function comentar(e) {
  e.preventDefault();
  if (verSesion()?.rol !== "user") return;
  const input = document.getElementById("commentInput");
  comentarios.unshift({ id: Date.now(), autor: verSesion().usuario, texto: input.value.trim() });
  localStorage.setItem("comentarios", JSON.stringify(comentarios));
  input.value = "";
  pintarComentarios();
}

function pintarComentarios() {
  const admin = esAdmin();
  document.getElementById("commentsCount").textContent = comentarios.length;
  document.getElementById("commentsList").innerHTML = comentarios.length
    ? comentarios.map((c) => `
        <div class="list-group-item d-flex justify-content-between align-items-center">
          <div><b style="color:#ffe81f">${c.autor}</b>: ${c.texto}</div>
          ${admin ? `<button class="btn btn-sm btn-outline-danger" onclick="borrarComentario(${c.id})">Eliminar</button>` : ""}
        </div>`).join("")
    : `<div class="list-group-item text-muted">Sin comentarios.</div>`;
}

function borrarComentario(id) {
  if (!esAdmin()) return;
  comentarios = comentarios.filter((c) => c.id !== id);
  localStorage.setItem("comentarios", JSON.stringify(comentarios));
  pintarComentarios();
}

document.addEventListener("DOMContentLoaded", () => {
  modalCrud = new bootstrap.Modal(document.getElementById("crudModal"));
  const wikiEl = document.getElementById("wikiModal");
  if (wikiEl) modalWiki = new bootstrap.Modal(wikiEl);

  document.getElementById("roleSelect").addEventListener("change", (e) => {
    document.getElementById("tokenGroup").classList.toggle("d-none", e.target.value !== "admin");
  });
  document.getElementById("loginForm").addEventListener("submit", login);
  document.getElementById("refreshApiBtn").addEventListener("click", () => cargarSWAPI(true));
  document.getElementById("openCreateModalBtn").addEventListener("click", abrirCrear);
  document.getElementById("searchInput").addEventListener("input", pintarPersonajes);
  document.getElementById("genderFilter").addEventListener("change", pintarPersonajes);
  document.getElementById("crudForm").addEventListener("submit", guardarCrud);
  document.getElementById("commentForm").addEventListener("submit", comentar);
  actualizarVista();
});
