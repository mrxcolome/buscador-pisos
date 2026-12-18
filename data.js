// Selección de pisos. Cada búsqueda nueva añade o actualiza entradas aquí.
// approx: true = el anuncio no da la calle; el círculo marca la zona probable.
window.BUSQUEDA = {
  actualizado: "2026-12-18",
  criterios: { precioMax: 575000, m2Min: 120, hab: 4, banos: 2, ascensor: true, alto: true, exterior: true, reformar: true }
};
window.PISOS = [
  {
    id: "ya-51945-113298502",
    titulo: "4 habitaciones por reformar, con chimenea y terraza cubierta",
    precio: 650000, m2: 110, hab: 4, banos: 2, planta: 3,
    exterior: true, ascensor: true, reformar: true,
    zona: "Sant Gervasi - Galvany (calle no publicada)",
    lat: 41.3962, lon: 2.1452, approx: true,
    portal: "yaencontre", agencia: "Engel & Völkers Barcelona (ref. W-04CFB5)",
    url: "https://www.yaencontre.com/venta/piso/inmueble-51945-113298502",
    visto: "2026-12-17",
    extras: ["Terraza cubierta recuperable", "Calefacción gas natural", "Edificio de 1966", "Certificado energético G", "Bajada de precio"],
    descripcion: "Piso de cuatro dormitorios pendiente de reforma. Salón-comedor con chimenea y una terraza cubierta que se podría recuperar. Zona intermedia con cocina independiente con galería, dos dormitorios y un baño; en la parte trasera, otros dos dormitorios dobles y el segundo baño.",
    nota: "El que más encaja en estado (a reformar, exterior, ascensor). Falla en metros (110 frente a 120) y supera el presupuesto en 75.000 €, pero tiene bajada de precio: margen para negociar."
  },
  {
    id: "ya-86463-112775021",
    titulo: "126 m², 4 habitaciones, oportunidad de reforma",
    precio: 650000, m2: 126, hab: 4, banos: 2, planta: 2,
    exterior: null, ascensor: true, reformar: true,
    zona: "Entorno Balmes - Pàdua (calle no publicada)",
    lat: 41.4031, lon: 2.1434, approx: true,
    portal: "yaencontre", agencia: "",
    url: "https://www.yaencontre.com/venta/piso/inmueble-86463-112775021",
    visto: "2026-10-29",
    extras: ["Ascensor"],
    descripcion: "Piso de 126 m² con cuatro habitaciones y dos baños, anunciado como oportunidad de reforma en la zona Balmes - Pàdua.",
    nota: "Único con más de 120 m² y a reformar. Está algo por encima de Gala Placídia, fuera de la zona inicial. Visto en octubre: puede estar ya vendido."
  },
  {
    id: "ya-53292-112809358",
    titulo: "4 habitaciones clásico junto a Plaça Adrià",
    precio: 720000, m2: 118, hab: 4, banos: 2, planta: 1,
    exterior: true, ascensor: true, reformar: false,
    zona: "Calle Santaló, junto a Plaça Adrià",
    lat: 41.4009, lon: 2.1394, approx: true,
    portal: "yaencontre", agencia: "Barna Piso",
    url: "https://www.yaencontre.com/venta/piso/inmueble-53292-112809358",
    visto: "2026-12-05",
    extras: ["118 m² construidos, 106 útiles", "Chimenea", "Parquet en espiga", "Galería", "Certificado E", "ITP estimado 73.200 €"],
    descripcion: "Vivienda amplia de cuatro dormitorios (tres dobles y uno individual), salón-comedor con chimenea, suelo de parquet en espiga, cocina independiente y galería. Estilo clásico barcelonés; cocina y baños para actualizar.",
    nota: "Buen estado con cocina y baños por actualizar. Primera planta, no es alto. Sobre presupuesto."
  },
  {
    id: "ya-82003-113243758",
    titulo: "136 m², 4 habitaciones, exterior con ascensor",
    precio: 850000, m2: 136, hab: 4, banos: 2, planta: 3,
    exterior: true, ascensor: true, reformar: null,
    zona: "Sant Gervasi - Galvany (calle no publicada)",
    lat: 41.3947, lon: 2.1447, approx: true,
    portal: "yaencontre", agencia: "",
    url: "https://www.yaencontre.com/venta/piso/inmueble-82003-113243758",
    visto: "2026-12-18",
    extras: [],
    descripcion: "Piso de 136 m², cuatro habitaciones y dos baños, tercera planta, exterior y con ascensor.",
    nota: "Encaja en tamaño y distribución; el precio queda muy lejos. De referencia para comparar €/m²."
  },
  {
    id: "ya-22886-113277791",
    titulo: "130 m² en quinta planta",
    precio: 900000, m2: 130, hab: 4, banos: 2, planta: 5,
    exterior: null, ascensor: null, reformar: null,
    zona: "Sant Gervasi - Galvany (calle no publicada)",
    lat: 41.3955, lon: 2.1478, approx: true,
    portal: "yaencontre", agencia: "",
    url: "https://www.yaencontre.com/venta/piso/inmueble-22886-113277791",
    visto: "2026-12-18",
    extras: [],
    descripcion: "Piso de 130 m² con cuatro habitaciones y dos baños en quinta planta.",
    nota: "Alto y grande; sobre presupuesto. Falta confirmar ascensor, exterior y estado."
  },
  {
    id: "ya-56981-113334375",
    titulo: "4 habitaciones en cuarta planta, orientación este",
    precio: 580000, m2: 96, hab: 4, banos: 1, planta: 4,
    exterior: true, ascensor: true, reformar: null,
    zona: "Sant Gervasi - Galvany (calle no publicada)",
    lat: 41.3972, lon: 2.1490, approx: true,
    portal: "yaencontre", agencia: "",
    url: "https://www.yaencontre.com/venta/piso/inmueble-56981-113334375",
    visto: "2026-12-18",
    extras: ["Orientación este"],
    descripcion: "Piso de 96 m² con cuatro habitaciones y un baño, cuarta planta con ascensor, orientación este.",
    nota: "El más cerca del presupuesto, pero pequeño y con un solo baño."
  }
];
