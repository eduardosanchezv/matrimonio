import type { Data, Moment, Settings, Task, Vendor } from "./types";

const AJUSTES: Settings = {
  id: "main",
  novio: "",
  novia: "",
  date: "2027-09-25",
  ceremonyTime: "",
  ceremonyPlace: "",
  ceremonyMap: "",
  partyTime: "",
  partyPlace: "",
  partyMap: "",
  dressCode: "",
  giftUrl: "",
  giftNote: "",
  rsvpDeadline: "2027-08-20",
  inviteText: "Nos casamos y queremos celebrarlo contigo.",
  budget: 0,
};

type T = [title: string, category: string, due: string, notes?: string, extra?: "clave" | "listo" | "clave-listo"];

// Plan pensado para el sábado 25 de septiembre de 2027, una semana después de Fiestas Patrias.
const TAREAS: T[] = [
  // Ya resuelto
  ["Reservar centro de eventos", "Fiesta", "", "", "clave-listo"],
  ["Reservar iglesia", "Ceremonia", "", "", "clave-listo"],
  ["Comprar argollas", "Ceremonia", "", "", "clave-listo"],
  ["Reservar fotógrafos", "Foto y video", "", "", "clave-listo"],
  ["Reservar luna de miel", "Luna de miel", "", "", "clave-listo"],

  // Enero
  ["Definir el presupuesto total y anotar lo ya abonado", "Fiesta", "2027-01-15", "En Proveedores: monto total, abonos y fecha de cada saldo de lo que ya reservaron.", "clave"],
  ["Hacer la primera lista de invitados", "Invitados", "2027-01-20", "Partan con todos y luego marquen imprescindibles. El número define banquete, mesas e invitaciones.", "clave"],
  ["Releer los contratos ya firmados", "Fiesta", "2027-01-22", "Horario de término, costo de hora extra, mínimo de personas, política de cambio de fecha y qué proveedores externos permiten."],
  ["Preguntar al centro de eventos qué incluye y qué no", "Fiesta", "2027-01-25", "Banquete, barra, DJ, iluminación, mantelería, generador, estacionamiento, guardarropía, calefacción, derechos musicales (SCD)."],
  ["Confirmar banquete y barra", "Fiesta", "2027-01-31", "Si no viene con el centro de eventos, es lo más urgente por cerrar. Pregunten por el valor por niño y por el menú de los proveedores.", "clave"],
  ["Preguntar en la parroquia por el expediente matrimonial", "Ceremonia", "2027-01-31", "Pidan la lista de documentos y las fechas del curso prematrimonial. Varía según la parroquia.", "clave"],

  // Febrero
  ["Reservar DJ o música en vivo", "Animación", "2027-02-15", "Confirmen si trae sonido, micrófonos e iluminación.", "clave"],
  ["Cotizar robots LED y animadores de fiesta", "Animación", "2027-02-20", "Pidan 3 cotizaciones con: duración del show, cantidad de robots, CO2 o chispas frías, traslado y si necesitan permiso del local."],
  ["Preguntar al local si permite robots LED, humo, CO2 y chispas frías", "Animación", "2027-02-20", "Algunos recintos lo restringen por detectores de humo o altura. Háganlo antes de pagar la reserva."],
  ["Reservar video, si no viene con los fotógrafos", "Foto y video", "2027-02-28"],
  ["Empezar a buscar vestido de novia", "Vestuario", "2027-02-28", "Entre encargo y pruebas puede tomar de 4 a 8 meses.", "clave"],
  ["Decidir si contratar coordinador/a para el día", "Día D", "2027-02-28", "Es de lo que más se arrepienten de no tener: alguien que resuelva para que ustedes disfruten."],

  // Marzo
  ["Crear la lista en milistadenovios.cl", "Regalos", "2027-03-15", "El sitio informa que ustedes reciben el monto íntegro y que al invitado se le suma un 10%. Sus términos lo redactan distinto: confírmenlo con ellos antes de publicarla.", "clave"],
  ["Elegir los deseos de la lista y sus montos", "Regalos", "2027-03-25", "Mezclen montos chicos, medianos y grandes para que todos puedan aportar. Ideas: experiencias de la luna de miel, cosas para la casa."],
  ["Inscribirse en el curso prematrimonial", "Ceremonia", "2027-03-15", "Los cupos se llenan antes de la temporada de primavera."],
  ["Pedir certificados de bautismo actualizados", "Ceremonia", "2027-03-31", "Se piden en la parroquia donde cada uno se bautizó. Pregunten qué antigüedad máxima aceptan."],
  ["Reservar peluquería y maquillaje", "Vestuario", "2027-03-31", "Incluyan prueba previa y a quienes más se arreglarán ese día."],
  ["Reservar robots LED y animación", "Animación", "2027-03-31", "Dejen por escrito horario, duración y montaje."],
  ["Reservar florista y decoración", "Decoración", "2027-03-31", "Iglesia, ramo, mesas y zona de baile."],

  // Abril
  ["Elegir padrinos, madrinas y testigos", "Ceremonia", "2027-04-15", "Confirmen con la parroquia y el Registro Civil cuántos testigos necesita cada ceremonia. Para el civil: mayores de 18 y con cédula vigente."],
  ["Avisar la fecha a los invitados (save the date)", "Invitados", "2027-04-15", "Sobre todo a quienes viven fuera: la semana siguiente a Fiestas Patrias mucha gente viaja."],
  ["Encargar el vestido de novia", "Vestuario", "2027-04-20", "", "clave"],
  ["Definir el diseño de las invitaciones", "Invitados", "2027-04-30", "Mismo estilo para la versión física y la digital."],
  ["Reservar cabina de fotos o similar", "Animación", "2027-04-30", "Opcional."],
  ["Conversar el régimen de bienes", "Trámites", "2027-04-30", "Si no eligen, por defecto es sociedad conyugal. Las otras opciones son separación total y participación en los gananciales. Con dudas, consulten a un abogado."],
  ["Revisar vigencia de cédulas y pasaportes", "Luna de miel", "2027-04-30", "Muchos países exigen 6 meses de vigencia del pasaporte. Vean también visas y vacunas.", "clave"],

  // Mayo
  ["Comprar o arrendar el traje de novio", "Vestuario", "2027-05-20", "", "clave"],
  ["Hacer el curso prematrimonial", "Ceremonia", "2027-05-31"],
  ["Reservar el transporte de los novios", "Día D", "2027-05-31", "Iglesia, centro de eventos y regreso."],
  ["Evaluar buses o traslado para invitados", "Invitados", "2027-05-31", "Especialmente si el local queda lejos o habrá barra libre."],
  ["Averiguar alojamiento para invitados de fuera", "Invitados", "2027-05-31"],
  ["Mandar a imprimir las invitaciones físicas", "Invitados", "2027-05-31", "Pidan un 10% extra. Revisen nombres, fecha y dirección entre dos personas.", "clave"],
  ["Elegir la torta", "Fiesta", "2027-05-31"],

  // Junio
  ["Dejar listas las invitaciones digitales", "Invitados", "2027-06-15", "Completen hora, lugar, mapa y lista de regalos en Ajustes. Cada familia recibe su propio enlace para confirmar.", "clave"],
  ["Reservar hora en el Registro Civil", "Trámites", "2027-06-15", "Si se casan solo por la iglesia, reserven la hora para inscribir el matrimonio religioso dentro de los 15 días siguientes. Si harán el civil aparte, reserven la manifestación y la ceremonia. Se hace en línea con ClaveÚnica.", "clave"],
  ["Presentar el expediente matrimonial en la parroquia", "Ceremonia", "2027-06-20", "Un manual diocesano pide hacerlo al menos 3 meses antes. Confirmen el plazo de su parroquia.", "clave"],
  ["Hacer la degustación del menú", "Fiesta", "2027-06-30", "Lleven anotadas las alergias y dietas que ya conozcan."],
  ["Elegir la música de la ceremonia", "Ceremonia", "2027-06-30", "Coro o instrumentos, y pregunten qué canciones acepta la parroquia."],
  ["Elegir el vals o primer baile", "Animación", "2027-06-30"],

  // Julio
  ["Enviar las invitaciones", "Invitados", "2027-07-10", "Unos 2 meses y medio antes, con plazo para confirmar.", "clave"],
  ["Elegir lecturas y lectores de la misa", "Ceremonia", "2027-07-31"],
  ["Definir recuerdos para invitados", "Regalos", "2027-07-31", "Opcional: pantuflas, kit de resaca, semillas, etc."],
  ["Hacer la prueba de peinado y maquillaje", "Vestuario", "2027-07-31"],
  ["Comprar zapatos y accesorios, y ablandar los zapatos", "Vestuario", "2027-07-31"],
  ["Definir el plan de lluvia", "Fiesta", "2027-07-31", "Fines de septiembre todavía puede llover: carpa, paraguas, entrada a la iglesia y fotos bajo techo.", "clave"],

  // Agosto
  ["Avisar en el trabajo por el permiso de matrimonio", "Trámites", "2027-08-10", "La ley da 5 días hábiles pagados, además de las vacaciones. Consulten en RR.HH. con cuánta anticipación hay que avisar.", "clave"],
  ["Escribir los votos o discursos", "Ceremonia", "2027-08-15"],
  ["Pedir a papás o amigos que preparen su discurso", "Fiesta", "2027-08-15", "Acuerden máximo 3 minutos cada uno."],
  ["Llamar a quienes no han confirmado", "Invitados", "2027-08-21", "", "clave"],
  ["Entregar al DJ la lista de canciones sí y no", "Animación", "2027-08-25", "Incluyan las canciones que pidieron los invitados al confirmar."],
  ["Armar la distribución de mesas", "Invitados", "2027-08-31", "", "clave"],
  ["Hacer la última prueba de vestido y traje", "Vestuario", "2027-08-31", "Con los zapatos y la ropa interior definitivos."],
  ["Entregar a los fotógrafos la lista de fotos familiares", "Foto y video", "2027-08-31", "Con nombres y alguien de la familia que ayude a juntar a la gente."],
  ["Escribir el horario del día y enviarlo a los proveedores", "Día D", "2027-08-31", "Úsenlo desde la sección Día D.", "clave"],

  // Septiembre
  ["Confirmar el número final al banquete", "Fiesta", "2027-09-08", "Con niños, dietas especiales y el menú de fotógrafos, DJ y animadores.", "clave"],
  ["Confirmar horario y contacto con cada proveedor", "Día D", "2027-09-10", "Háganlo antes del 17: en Fiestas Patrias muchos no contestan.", "clave"],
  ["Retirar vestido y traje", "Vestuario", "2027-09-14", "Antes del feriado largo.", "clave"],
  ["Imprimir plano de mesas, números y tarjetas", "Decoración", "2027-09-14", "Las imprentas cierran en Fiestas Patrias."],
  ["Pagar los saldos pendientes", "Fiesta", "2027-09-15", "", "clave"],
  ["Preparar el kit de emergencia", "Día D", "2027-09-20", "Aguja e hilo, alfileres, cinta doble faz, parches para los pies, analgésico, pañuelos, quitamanchas, cargador portátil, snacks y agua."],
  ["Asignar quién guarda argollas, regalos, sobres y pertenencias", "Día D", "2027-09-20", "También quién retira la decoración y las cosas del local al terminar, y a qué hora."],
  ["Hacer el ensayo de la ceremonia", "Ceremonia", "2027-09-23"],
  ["Hacer las maletas de luna de miel y de la noche de bodas", "Luna de miel", "2027-09-23"],
  ["Preparar propinas y pagos del día en sobres", "Día D", "2027-09-23"],
  ["Entregar las argollas a quien las llevará", "Día D", "2027-09-24", "", "clave"],
  ["Comer algo y tomar agua durante el día", "Día D", "2027-09-25", "Suena obvio, pero es de lo que más se olvida. Pidan que les guarden un plato."],

  // Después
  ["Inscribir el matrimonio religioso en el Registro Civil", "Trámites", "2027-10-08", "Plazo legal: 15 días desde la ceremonia (Ley 21.676), es decir, hasta el 10 de octubre, que cae domingo. Si no se inscribe a tiempo, no tiene efecto civil. Ojo si la luna de miel parte antes: háganlo antes de viajar. No aplica si ya se casaron por el civil.", "clave"],
  ["Devolver arriendos (traje, decoración)", "Vestuario", "2027-10-01", "Déjenlo encargado si salen de viaje."],
  ["Agradecer a los invitados y por los regalos", "Regalos", "2027-10-31"],
  ["Revisar fotos y video, y elegir el álbum", "Foto y video", "2027-11-30"],
];

const v = (id: string, name: string, category: string, status: Vendor["status"], notes = ""): Vendor => ({
  id, name, category, status, notes, contact: "", phone: "", url: "", total: 0, payments: [],
});

const m = (n: number, time: string, title: string, owner = "", notes = ""): Moment => ({
  id: `m${n}`, time, title, owner, notes, place: "",
});

export function semilla(): Data {
  const tasks: Task[] = TAREAS.map(([title, category, due, notes = "", extra], i) => ({
    id: `t${i + 1}`,
    title,
    category,
    due,
    notes,
    owner: "ambos",
    status: extra?.includes("listo") ? "listo" : "pendiente",
    key: Boolean(extra?.includes("clave")),
  }));
  return {
    settings: [AJUSTES],
    tasks,
    invitations: [],
    guests: [],
    tables: [],
    vendors: [
      v("v1", "Centro de eventos", "Fiesta", "reservado"),
      v("v2", "Iglesia", "Ceremonia", "reservado"),
      v("v3", "Fotógrafos", "Foto y video", "reservado"),
      v("v4", "Argollas", "Ceremonia", "pagado"),
      v("v5", "Luna de miel", "Luna de miel", "reservado"),
      v("v6", "Robots LED", "Animación", "por_cotizar", "Preguntar: duración, cantidad de robots, CO2 o chispas frías, traslado, espacio y altura que necesitan."),
      v("v7", "DJ", "Animación", "por_cotizar"),
      v("v8", "Banquete y barra", "Fiesta", "por_cotizar", "Si viene incluido con el centro de eventos, elimínenlo de aquí."),
    ],
    // Borrador: ajustar a la hora real de la iglesia. A fines de septiembre se oculta el sol cerca de las 19:30 en Santiago.
    moments: [
      m(1, "10:00", "Desayuno de verdad", "Ambos"),
      m(2, "11:00", "Peinado y maquillaje", "Novia"),
      m(3, "14:00", "Fotos de los preparativos", "Fotógrafos"),
      m(4, "15:00", "Llega decoración a la iglesia", "Florista"),
      m(5, "16:15", "Novio y testigos en la iglesia", "Novio", "Con argollas y documentos"),
      m(6, "17:00", "Ceremonia"),
      m(7, "18:15", "Fotos familiares y de pareja", "Fotógrafos", "Aprovechar la luz: el sol se pone cerca de las 19:30"),
      m(8, "18:30", "Cóctel de bienvenida", "Centro de eventos"),
      m(9, "20:00", "Entrada de los novios"),
      m(10, "20:15", "Cena", "Banquete", "Confirmar que ustedes también coman"),
      m(11, "21:30", "Discursos"),
      m(12, "22:00", "Primer baile y apertura de pista", "DJ"),
      m(13, "23:30", "Hora loca y robots LED", "Animación", "Que lleguen al menos 45 minutos antes para vestirse"),
      m(14, "00:30", "Torta y ramo"),
      m(15, "01:30", "Bajón nocturno", "Banquete"),
      m(16, "03:00", "Cierre y retiro de cosas", "", "Quién se lleva regalos, sobres y decoración"),
    ],
  };
}
