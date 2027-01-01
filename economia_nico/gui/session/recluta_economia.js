// Mod economia: la finestra "Recluta" del municipio.

var g_ReclutaEdificio = 0;
var g_ReclutaNobile = 0;      // 0: nessuna scorta, le reclute restano libere
var g_ReclutaNobili = [];
var g_ReclutaQuando = 0;
var g_ReclutaPagina = "uomini";   // oppure "campioni"

function economiaApriRecluta()
{
	const edificio = g_Selection.toList().find(ent => GetEntityState(ent)?.economiaRecluta);
	if (edificio === undefined)
		return;
	g_ReclutaEdificio = edificio;
	g_ReclutaQuando = 0;
	Engine.GetGUIObjectByName("economiaFinestraRecluta").hidden = false;
	economiaAggiornaRecluta();
}

function economiaChiudiRecluta()
{
	Engine.GetGUIObjectByName("economiaFinestraRecluta").hidden = true;
}

function economiaAggiornaRecluta()
{
	if (Engine.GetGUIObjectByName("economiaFinestraRecluta").hidden || Date.now() - g_ReclutaQuando < 300)
		return;
	g_ReclutaQuando = Date.now();
	const dati = Engine.GuiInterfaceCall("EconomiaRecluta", { "edificio": g_ReclutaEdificio });
	if (!dati)
	{
		economiaChiudiRecluta();
		return;
	}
	g_ReclutaNobili = dati.nobili;
	const nobile = dati.nobili.find(n => n.id === g_ReclutaNobile);
	if (!nobile)
		g_ReclutaNobile = 0;
	Engine.GetGUIObjectByName("economiaReclutaCassa").caption =
		coloredText("Treasury: " + dati.cassa + " denarii", "240 200 75") + "     Free places: " + dati.posti;
	const campioni = g_ReclutaPagina == "campioni";
	Engine.GetGUIObjectByName("economiaReclutaPaginaUomini").enabled = campioni;
	Engine.GetGUIObjectByName("economiaReclutaPaginaCampioni").enabled = !campioni;
	const elenco = campioni ? dati.campioni.map(economiaReclutaCampione) : dati.tipi;
	Engine.GetGUIObjectByName("economiaReclutaVuota").hidden = elenco.length > 0;
	for (let i = 0; i < 6; ++i)
	{
		const tipo = elenco[i];
		const riga = Engine.GetGUIObjectByName("economiaReclutaRiga[" + i + "]");
		riga.hidden = !tipo;
		if (!tipo)
			continue;
		riga.size = { "left": 0, "top": i * 50, "right": 0, "bottom": i * 50 + 46, "rright": 100 };
		Engine.GetGUIObjectByName("economiaReclutaNome[" + i + "]").caption = tipo.nome;
		const ritratto = GetTemplateData(tipo.modello)?.icon;
		const immagine = Engine.GetGUIObjectByName("economiaReclutaRitratto[" + i + "]");
		immagine.hidden = !ritratto;
		if (ritratto)
			immagine.sprite = "stretched:" + (tipo.bloccato ? "grayscale:" : "") + "session/portraits/" + ritratto;
		Engine.GetGUIObjectByName("economiaReclutaCosa[" + i + "]").caption =
			tipo.bloccato ? coloredText(tipo.bloccato, "238 141 107") : tipo.cosa;
		Engine.GetGUIObjectByName("economiaReclutaPrezzo[" + i + "]").caption = coloredText(tipo.prezzo + " denarii", "240 200 75");
		for (const [nome, quanti] of [["Uno", 1], ["Cinque", 5]])
		{
			const bottone = Engine.GetGUIObjectByName("economiaRecluta" + nome + "[" + i + "]");
			const possibili = Math.min(quanti, dati.posti, Math.floor(dati.cassa / tipo.prezzo));
			bottone.caption = "+" + quanti;
			bottone.enabled = !tipo.bloccato && possibili > 0;
			bottone.tooltip = tipo.bloccato ? tipo.bloccato + "." : !dati.posti ? "No room: build more houses." :
				possibili <= 0 ? "Not enough denarii." :
				"Recruit " + quanti + " (" + quanti * tipo.prezzo + " denarii)" +
				(possibili < quanti ? ". Now only this many would arrive: " + possibili + "." : ".");
			bottone.onPress = () => economiaRecluta(tipo.id, quanti, tipo.modello);
		}
	}
	const scorta = Engine.GetGUIObjectByName("economiaReclutaScorta");
	scorta.enabled = dati.nobili.length > 0;
	scorta.caption = !dati.nobili.length ? "You do not have a noble yet" :
		nobile ? nobile.nome + " (places: " + nobile.liberi + ")" : "Nobody, they stay free";
	scorta.tooltip = "Click to choose a noble: recruited soldiers immediately escort them, in formation.";
	Engine.GetGUIObjectByName("economiaReclutaNota").caption = nobile && !nobile.liberi ?
		coloredText(nobile.nome + " has a full escort: the soldiers stay free.", "238 141 107") : "";
}

/** Un campione nella lista: nome e armi dal gioco, e che cosa manca se non si puo' ancora avere. */
function economiaReclutaCampione(campione)
{
	const modello = GetTemplateData(campione.modello);
	const edificio = campione.edificio && GetTemplateData(campione.edificio);
	return {
		"id": "campione", "modello": campione.modello, "prezzo": campione.prezzo,
		"nome": modello?.name?.generic || "Champion",
		"cosa": modello?.name?.specific || "Elite soldier",
		"bloccato": edificio ? "You need: " + edificio.name.generic : campione.bloccato
	};
}

function economiaReclutaMostra(pagina)
{
	g_ReclutaPagina = pagina;
	g_ReclutaQuando = 0;
	economiaAggiornaRecluta();
}

function economiaReclutaCambiaScorta()
{
	const scelte = [0, ...g_ReclutaNobili.map(n => n.id)];
	g_ReclutaNobile = scelte[(scelte.indexOf(g_ReclutaNobile) + 1) % scelte.length];
	g_ReclutaQuando = 0;
	economiaAggiornaRecluta();
}

function economiaRecluta(tipo, quanti, modello)
{
	if (Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-recluta", "entities": [g_ReclutaEdificio], "tipo": tipo, "quanti": quanti, "nobile": g_ReclutaNobile, "modello": modello });
}
