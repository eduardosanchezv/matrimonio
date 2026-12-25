"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { useBoda } from "@/components/Provider";
import { Campo, Hoja, Opciones, Vacio } from "@/components/ui";
import { CATEGORIAS, NOMBRE_ESTADO_TAREA, type Task } from "@/lib/types";
import { fechaCorta, hoyCL, mesLargo, sinTildes, uid } from "@/lib/util";

const DUENOS = { ambos: "Ambos", novio: "Novio", novia: "Novia", otro: "Otra persona" };

export default function Pagina() {
  return (
    <Suspense>
      <Checklist />
    </Suspense>
  );
}

function Checklist() {
  const { data, cambiar, eliminar } = useBoda();
  const router = useRouter();
  const params = useSearchParams();
  const [area, setArea] = useState(params.get("area") ?? "");
  const [dueno, setDueno] = useState("");
  const [busca, setBusca] = useState("");
  const [nueva, setNueva] = useState("");
  const [edita, setEdita] = useState<Task | null>(() => data.tasks.find((t) => t.id === params.get("tarea")) ?? null);
  const hoy = hoyCL();

  const visibles = data.tasks
    .filter(
      (t) =>
        (!area || t.category === area) &&
        (!dueno || t.owner === dueno) &&
        (!busca || sinTildes(`${t.title} ${t.notes}`).includes(sinTildes(busca))),
    )
    .sort((a, b) => (a.due || "9").localeCompare(b.due || "9") || Number(b.key) - Number(a.key) || a.title.localeCompare(b.title));
  const abiertas = visibles.filter((t) => t.status !== "listo");
  const listas = visibles.filter((t) => t.status === "listo");
  const grupos = new Map<string, Task[]>();
  for (const t of abiertas) {
    const g = !t.due ? "Sin fecha" : t.due < hoy ? "Atrasadas" : mesLargo(t.due);
    grupos.set(g, [...(grupos.get(g) ?? []), t]);
  }

  const cerrar = () => {
    setEdita(null);
    if (params.get("tarea")) router.replace("/checklist", { scroll: false });
  };
  const agregar = (e: FormEvent) => {
    e.preventDefault();
    setEdita({ id: uid(), title: nueva.trim(), category: area || "Fiesta", due: "", owner: "ambos", status: "pendiente", key: false, notes: "" });
  };
  const existe = edita && data.tasks.some((t) => t.id === edita.id);
  const guardar = () => {
    if (!edita) return;
    const ok = existe
      ? cambiar([{ op: "update", col: "tasks", id: edita.id, value: edita }])
      : cambiar([{ op: "create", col: "tasks", value: edita }], { texto: "Tarea agregada" });
    if (!ok) return;
    if (!existe) setNueva("");
    cerrar();
  };

  const fila = (t: Task) => (
    <li key={t.id} className={`tarea ${t.status}`}>
      <input
        type="checkbox"
        aria-label={`Marcar lista: ${t.title}`}
        checked={t.status === "listo"}
        onChange={(e) => {
          const listo = e.target.checked;
          cambiar(
            [{ op: "update", col: "tasks", id: t.id, value: { status: listo ? "listo" : "pendiente" } }],
            listo
              ? { texto: `Lista: ${t.title}`, deshacer: () => cambiar([{ op: "update", col: "tasks", id: t.id, value: { status: t.status } }]) }
              : undefined,
          );
        }}
      />
      <button className="tarea-texto" onClick={() => setEdita(t)}>
        <span className="tarea-titulo">
          {t.title}
          {t.key && t.status !== "listo" && <em className="clave">Clave</em>}
          {t.status === "en_curso" && <em className="curso">En curso</em>}
        </span>
        <span className={`meta ${t.due && t.due < hoy && t.status !== "listo" ? "tarde" : ""}`}>
          {[t.due && fechaCorta(t.due), t.category, t.owner !== "ambos" && DUENOS[t.owner]].filter(Boolean).join(" · ")}
        </span>
      </button>
    </li>
  );

  return (
    <>
      <h1>Checklist</h1>
      <form className="agregar" onSubmit={agregar}>
        <input aria-label="Nueva tarea" placeholder="¿Qué más hay que hacer?" value={nueva} onChange={(e) => setNueva(e.target.value)} />
        <button className="btn">Agregar</button>
      </form>
      <div className="filtros">
        <select aria-label="Área" value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">Todas las áreas</option>
          {CATEGORIAS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Responsable" value={dueno} onChange={(e) => setDueno(e.target.value)}>
          <option value="">Todos los responsables</option>
          {Object.entries(DUENOS).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
        <input type="search" aria-label="Buscar" placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {[...grupos].map(([g, ts]) => (
        <section key={g}>
          <h2 className={`grupo ${g === "Atrasadas" ? "tarde" : ""}`}>
            {g} <small>{ts.length}</small>
          </h2>
          <ul className="lista">{ts.map(fila)}</ul>
        </section>
      ))}
      {!visibles.length && <Vacio titulo="Nada por aquí">Prueben con otro filtro o agreguen una tarea arriba.</Vacio>}
      {listas.length > 0 && (
        <details open={!abiertas.length}>
          <summary>
            Listas <small>{listas.length}</small>
          </summary>
          <ul className="lista">{listas.map(fila)}</ul>
        </details>
      )}

      {edita && (
        <Hoja
          titulo={existe ? "Editar tarea" : "Nueva tarea"}
          cerrar={cerrar}
          guardar={guardar}
          eliminar={
            existe
              ? () => {
                  const original = data.tasks.find((t) => t.id === edita.id)!;
                  eliminar([{ op: "delete", col: "tasks", id: edita.id }], [{ op: "create", col: "tasks", value: original }], "Tarea eliminada");
                  cerrar();
                }
              : undefined
          }
        >
          <Campo label="Tarea" ancho>
            <input required maxLength={200} value={edita.title} onChange={(e) => setEdita({ ...edita, title: e.target.value })} />
          </Campo>
          <Campo label="Fecha límite">
            <input type="date" value={edita.due} onChange={(e) => setEdita({ ...edita, due: e.target.value })} />
          </Campo>
          <Campo label="Área">
            <select value={edita.category} onChange={(e) => setEdita({ ...edita, category: e.target.value })}>
              {CATEGORIAS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Campo>
          <Campo label="Responsable">
            <Opciones valor={edita.owner} opciones={DUENOS} cambiar={(owner) => setEdita({ ...edita, owner })} />
          </Campo>
          <Campo label="Estado">
            <Opciones valor={edita.status} opciones={NOMBRE_ESTADO_TAREA} cambiar={(status) => setEdita({ ...edita, status })} />
          </Campo>
          <Campo label="Notas" ancho>
            <textarea rows={5} maxLength={4000} value={edita.notes} onChange={(e) => setEdita({ ...edita, notes: e.target.value })} />
          </Campo>
          <label className="check ancho">
            <input type="checkbox" checked={edita.key} onChange={(e) => setEdita({ ...edita, key: e.target.checked })} />
            Es clave: si falla, afecta todo lo demás
          </label>
        </Hoja>
      )}
    </>
  );
}
