// Mod economia: linguetta Popolo divisa in Tutti, Guerrieri, Nobili, Lavoratori e Mercanti.
// "Tutti" e' l'elenco con la scheda (uomini_economia.js). Le altre quattro hanno filtri, righe da scegliere
// e azioni per i scelti (o per tutta la lista). Prima di ogni azione si mostra il costo e si chiede conferma.

var ECONOMIA_GRUPPI_POPOLO = [["tutti", "All"], ["guerrieri", "Warriors"], ["nobili", "Nobles"], ["lavoratori", "Workers"], ["mercanti", "Merchants"]];
var ECONOMIA_RIGHE_POPOLO = 11;
var ECONOMIA_DONO_GUI = 50, ECONOMIA_PRELIEVO_GUI = 10;

var g_PopoloGruppo = 0;
var g_PopoloFiltro = 0;       // 0 = tutta la categoria
var g_PopoloDa = 0;           // prima riga mostrata
var g_PopoloScelti = new Set();
var g_PopoloElenco = [];
var g_PopoloQuando = 0;
var g_PopoloInAttesa = null;  // azione in attesa di conferma

var economiaScontento = u => u.umoreChiave === "scontento" || u.umoreChiave === "rivolta";
var economiaSenzaArmi = u => !Object.keys(u.equip).some(t => u.equip[t].livello);

var ECONOMIA_FILTRI_POPOLO = {
	"guerrieri": [["Unhappy", economiaScontento], ["Unarmed", economiaSenzaArmi], ["No lord", u => !u.signore], ["Missed pay", u => u.senzaPaga]],
	"nobili": [["Unhappy", economiaScontento], ["No office", u => !u.carica && !u.re], ["No guards", u => !u.idGuardie.length]],
	"lavoratori": [["Idle", u => u.fermo], ["Unhappy", economiaScontento], ["Can advance", u => u.puoMercante || u.puoNotabile || u.puoTitolo], ["Slaves", u => u.schiavo]],
	"mercanti": [["Unhappy", economiaScontento], ["No load", u => !u.carico], ["Manual route", u => !u.rottaAuto]]
};

function economiaNomeUomo(u)
{
	if (u.nome)
		return u.nome;
	const tipo = GetTemplateData(u.template).name;
	return tipo.specific || tipo.generic;
}

function economiaUmoreInLista(u)
{
	return u.umore === null ? "-" : '[color="' + ECONOMIA_COLORI_UMORE[u.umoreChiave] + '"]' + u.umore + " " + u.umoreNome + "[/color]";
}

function economiaPiu(v)
{
	return v > 0 ? coloredText("+" + v + "%", "127 220 127") : v < 0 ? coloredText(v + "%", "238 141 107") : "-";
}

function economiaTestoArmi(u)
{
	const nomi = { "spada": "spada", "lancia": "lancia", "scudo": "scudo", "arco": "arco" };
	return Object.keys(nomi).filter(t => u.equip[t] && u.equip[t].livello).map(t => nomi[t] + " " + u.equip[t].livello).join(", ") || "none";
}

var ECONOMIA_COLONNE_POPOLO = {
	"guerrieri": [["Type", u => u.tipo.replace("Javelineer", "Javel.").replace(" on horseback", " (mtd.)")], ["Attack", u => economiaPiu(u.attacco)], ["Health", u => economiaPiu(u.salute)],
		["Arms", economiaTestoArmi], ["Lord", u => u.signore || "-"], ["Happiness", economiaUmoreInLista], ["Purse", u => u.borsa]],
	"nobili": [["Purse", u => u.re ? "cassa" : u.borsa], ["Shares", u => u.quote], ["Subjects", u => u.sudditi], ["Guards", u => u.idGuardie.length],
		["Office", u => u.re ? "King" : u.carica ? u.carica[0].toUpperCase() + u.carica.slice(1) : "-"], ["Villas", u => u.ville], ["Happiness", economiaUmoreInLista]],
	"lavoratori": [["What it does", u => u.fermo ? coloredText("IDLE", "245 160 50") : u.lavoro], ["Yield yesterday", u => u.reso], ["Shares", u => u.quote],
		["Career", u => u.puoMercante || u.puoNotabile || u.puoTitolo ? "can advance" : u.schiavo ? "schiavo" : "-"], ["Lord", u => u.signore || "-"],
		["Happiness", economiaUmoreInLista], ["Purse", u => u.borsa]],
	"mercanti": [["Load", u => u.carico || "empty"], ["Goes to", u => u.verso || "-"], ["Route", u => u.rottaAuto ? "automatic" : "manual"], ["Shares", u => u.quote],
		["Pay", u => u.paga], ["Happiness", economiaUmoreInLista], ["Purse", u => u.borsa]]
};

function economiaGruppoNome()
{
	return ECONOMIA_GRUPPI_POPOLO[g_PopoloGruppo][0];
}

function economiaDellaCategoria()
{
	const gruppo = economiaGruppoNome();
	return g_PopoloElenco.filter(u => u.gruppo === gruppo);
}

function economiaInLista()
{
	const tutti = economiaDellaCategoria();
	return g_PopoloFiltro ? tutti.filter(ECONOMIA_FILTRI_POPOLO[economiaGruppoNome()][g_PopoloFiltro - 1][1]) : tutti;
}

/** Su chi agiscono i bottoni: le righe scelte, oppure tutta la lista. */
function economiaBersagli()
{
	const lista = economiaInLista();
	const scelti = lista.filter(u => g_PopoloScelti.has(u.ent));
	return scelti.length ? scelti : lista;
}

function economiaScegliGruppo(indice)
{
	g_PopoloGruppo = indice;
	g_PopoloFiltro = 0;
	g_PopoloDa = 0;
	g_PopoloScelti.clear();
	g_PopoloInAttesa = null;
	g_PopoloQuando = 0;
	g_EconomiaElencoPrima = "";
	Engine.GetGUIObjectByName("economiaPopoloTutti").hidden = indice !== 0;
	Engine.GetGUIObjectByName("economiaGruppo").hidden = indice === 0;
	economiaAggiornaPopolo();
}

function economiaScegliFiltro(indice)
{
	g_PopoloFiltro = indice;
	g_PopoloDa = 0;
	g_PopoloScelti.clear();
	g_PopoloInAttesa = null;
	economiaDisegnaPopolo();
}

function economiaScorriGruppo(quante)
{
	g_PopoloDa = Math.max(0, Math.min(g_PopoloDa + quante, economiaInLista().length - ECONOMIA_RIGHE_POPOLO));
	economiaDisegnaPopolo();
}

function economiaClicRiga(riga)
{
	const u = economiaInLista()[g_PopoloDa + riga];
	if (!u)
		return;
	if (g_PopoloScelti.has(u.ent))
		g_PopoloScelti.delete(u.ent);
	else
		g_PopoloScelti.add(u.ent);
	g_PopoloInAttesa = null;
	economiaDisegnaPopolo();
}

function economiaTogliScelta()
{
	g_PopoloScelti.clear();
	g_PopoloInAttesa = null;
	economiaDisegnaPopolo();
}

function economiaSelezionaSulCampo(unita)
{
	const vive = unita.filter(ent => GetEntityState(ent)?.position);
	if (!vive.length)
		return;
	g_Selection.reset();
	g_Selection.addList(vive);
	const dove = GetEntityState(vive[0]).position;
	Engine.CameraMoveTo(dove.x, dove.z);
	economiaChiudiRegno();
}

function economiaMostraSullaMappa()
{
	economiaSelezionaSulCampo(economiaBersagli().map(u => u.ent));
}

function economiaApriSchedaScelta()
{
	const scelti = economiaInLista().filter(u => g_PopoloScelti.has(u.ent));
	if (scelti.length !== 1 || !GetEntityState(scelti[0].ent))
		return;
	g_Selection.reset();
	g_Selection.addList([scelti[0].ent]);
	economiaScegliGruppo(0);
	economiaAggiornaScheda();
}

function economiaAggiornaPopolo()
{
	if (Engine.GetGUIObjectByName("economiaUomini").hidden || Date.now() - g_PopoloQuando < 1000)
		return;
	g_PopoloQuando = Date.now();
	g_PopoloElenco = Engine.GuiInterfaceCall("EconomiaPopolo") || [];
	economiaDisegnaPopolo();
}

function economiaDisegnaPopolo()
{
	ECONOMIA_GRUPPI_POPOLO.forEach(([chiave, nome], i) =>
	{
		const quanti = g_PopoloElenco.filter(u => i === 0 || u.gruppo === chiave).length;
		const scritta = nome + " (" + quanti + ")";
		const tasto = Engine.GetGUIObjectByName("economiaGruppoTasto" + i);
		tasto.caption = scritta;
		economiaStileTasto(tasto, i === g_PopoloGruppo);
	});
	if (!g_PopoloGruppo)
		return;
	const gruppo = economiaGruppoNome();
	const tutti = economiaDellaCategoria();
	const lista = economiaInLista();
	g_PopoloDa = Math.max(0, Math.min(g_PopoloDa, lista.length - ECONOMIA_RIGHE_POPOLO));

	const somma = f => tutti.reduce((a, u) => a + (f(u) || 0), 0);
	// Il Re non ha un umore: non deve abbassare la media.
	const media = f =>
	{
		const con = tutti.filter(u => f(u) !== null && f(u) !== undefined);
		return con.length ? Math.round(con.reduce((a, u) => a + f(u), 0) / con.length) : 0;
	};
	const extra = {
		"guerrieri": ["Extra attack", "+" + media(u => u.attacco) + "%"],
		"nobili": ["Total subjects", somma(u => u.sudditi)],
		"lavoratori": ["Idle now", tutti.filter(u => u.fermo).length],
		"mercanti": ["With a load", tutti.filter(u => u.carico).length]
	}[gruppo];
	[["Count", tutti.length], ["Happiness", media(u => u.umore)], ["Unhappy", tutti.filter(economiaScontento).length],
		["Wages per day", somma(u => u.paga)], extra].forEach(([titolo, valore], i) =>
	{
		Engine.GetGUIObjectByName("economiaCartaT" + i).caption = titolo;
		Engine.GetGUIObjectByName("economiaCartaV" + i).caption = "" + valore;
	});

	const filtri = ECONOMIA_FILTRI_POPOLO[gruppo];
	for (let i = 0; i < 5; ++i)
	{
		const bottone = Engine.GetGUIObjectByName("economiaFiltro" + i);
		bottone.hidden = i > filtri.length;
		if (bottone.hidden)
			continue;
		const scritta = i ? filtri[i - 1][0] + " (" + tutti.filter(filtri[i - 1][1]).length + ")" : "Whole category";
		bottone.caption = scritta;
		economiaStileTasto(bottone, i === g_PopoloFiltro);
	}

	const colonne = ECONOMIA_COLONNE_POPOLO[gruppo];
	Engine.GetGUIObjectByName("economiaTesta0").caption = "Name";
	colonne.forEach(([titolo], c) => { Engine.GetGUIObjectByName("economiaTesta" + (c + 1)).caption = titolo; });
	for (let r = 0; r < ECONOMIA_RIGHE_POPOLO; ++r)
	{
		const u = lista[g_PopoloDa + r];
		Engine.GetGUIObjectByName("economiaRiga" + r).hidden = !u;
		if (!u)
			continue;
		const scelto = g_PopoloScelti.has(u.ent);
		Engine.GetGUIObjectByName("economiaRiga" + r + "_sfondo").sprite = scelto ? "EcoRigaScelta" : r % 2 ? "color:42 38 29 255" : "color:32 29 23 255";
		Engine.GetGUIObjectByName("economiaRiga" + r + "_0").caption = (scelto ? "» " : "") + economiaNomeUomo(u);
		colonne.forEach(([, valore], c) => { Engine.GetGUIObjectByName("economiaRiga" + r + "_" + (c + 1)).caption = "" + valore(u); });
	}
	Engine.GetGUIObjectByName("economiaSu").enabled = g_PopoloDa > 0;
	Engine.GetGUIObjectByName("economiaGiu").enabled = g_PopoloDa + ECONOMIA_RIGHE_POPOLO < lista.length;
	Engine.GetGUIObjectByName("economiaDove").caption = lista.length ?
		(g_PopoloDa + 1) + "-" + Math.min(lista.length, g_PopoloDa + ECONOMIA_RIGHE_POPOLO) + " of " + lista.length : "Nobody in this list.";

	const scelti = lista.filter(u => g_PopoloScelti.has(u.ent)).length;
	Engine.GetGUIObjectByName("economiaChi").caption = coloredText(scelti ? "Actions on " + scelti + " selected" : "Actions on all " + lista.length + " in list", "240 200 75");
	Engine.GetGUIObjectByName("economiaMappa").enabled = lista.length > 0;
	Engine.GetGUIObjectByName("economiaApriScheda").enabled = scelti === 1;
	Engine.GetGUIObjectByName("economiaTogliScelta").enabled = scelti > 0;

	economiaDisegnaAzioni(gruppo);
	Engine.GetGUIObjectByName("economiaConferma").hidden = !g_PopoloInAttesa;
	if (g_PopoloInAttesa)
		Engine.GetGUIObjectByName("economiaConfermaTesto").caption = g_PopoloInAttesa.testo;
}

/**
 * Un'azione: nome, icona, a chi si puo' fare, spiegazione del costo e l'ordine da mandare.
 * "ordine" riceve la lista delle unita' adatte.
 */
function economiaAzione(nome, icona, adatto, costo, ordine, chi)
{
	return { "nome": nome, "icona": icona, "adatto": adatto, "costo": costo, "ordine": ordine, "chi": chi };
}

function economiaManda(tipo, dati)
{
	return unita => Engine.PostNetworkCommand(Object.assign({ "type": tipo, "entities": unita }, dati));
}

function economiaFileAzioni(gruppo)
{
	const cassa = Math.floor(GetSimState().players[g_ViewedPlayer]?.resourceCounts.denari || 0);
	const gente = u => !u.schiavo && !u.re;
	const gratis = () => "No immediate cost.";

	const contentezza = [
		economiaAzione("Gift " + ECONOMIA_DONO_GUI, "economia/dono", gente,
			l => "Costs " + l.length * ECONOMIA_DONO_GUI + " denarii from the treasury (" + ECONOMIA_DONO_GUI + " each; the treasury has " + cassa + "). Happiness +10, once a day.",
			economiaManda("economia-dona", {})),
		economiaAzione("Withdraw " + ECONOMIA_PRELIEVO_GUI, "economia/preleva", u => gente(u) && u.borsa > 0,
			l => "Into the treasury go " + l.reduce((a, u) => a + Math.min(ECONOMIA_PRELIEVO_GUI, u.borsa), 0) + " denarii. Happiness drops.",
			economiaManda("economia-persona", { "ordine": "togli" })),
		economiaAzione("Take all", "economia/tutto", u => gente(u) && u.borsa > 0,
			l => "Into the treasury go " + l.reduce((a, u) => a + u.borsa, 0) + " denarii. Happiness drops a lot.",
			economiaManda("economia-persona", { "ordine": "tutto" }))];

	const quote = [["campo", "campo", "Field share"], ["magazzino", "magazzino", "Storeh. share"], ["mercato", "mercato", "Market share"]].map(([tipo, icona, nome]) =>
		economiaAzione(nome, "economia/" + icona, u => gente(u) && u.borsa >= u.prezziQuote[tipo],
			l => "Each buys a share with their purse (" + l[0].prezziQuote[tipo] + " denarii each), if there is a building with free shares.",
			economiaManda("economia-investi", { "tipo": tipo })));

	const armi = [["spada", "Sword"], ["lancia", "Spear"], ["scudo", "Shield"], ["arco", "Bow"]].map(([tipo, nome]) =>
		economiaAzione(nome + " +1", "economia/" + tipo, u => u.equip[tipo] && u.equip[tipo].puo,
			() => "One more level. Pieces come from the city's storage: whoever finds none stays as they are. Then there is upkeep every day.",
			economiaManda("economia-spada", { "tipo": tipo, "verso": 1 })));

	const paga = [["ridotta", "Reduced pay"], ["normale", "Normal pay"], ["generosa", "Generous pay"], ["doppia", "Double pay"]].map(([valore, nome]) =>
		economiaAzione(nome, "resources/denari", gente,
			() => "Changes the daily pay (reduced: half and more unhappy; generous: one and a half times; double: twice and happier).",
			economiaManda("economia-persona", { "ordine": "paga", "valore": valore })));
	const razione = [["scarsa", "Scant ration"], ["normale", "Normal ration"], ["abbondante", "Rich ration"]].map(([valore, nome]) =>
		economiaAzione(nome, "merci/pane", u => !u.re,
			() => "Changes how much they eat each day.",
			economiaManda("economia-persona", { "ordine": "razione", "valore": valore })));

	const giura = economiaAzione("Swear to noble", "economia/suddito", u => u.puoLegame && !u.legame,
		() => "They become guards or subjects of the nearest noble with room.", economiaManda("economia-suddito", { "azione": "giura" }));
	const sciogli = economiaAzione("Break bond", "economia/torna", u => u.legame && !u.schiavo,
		() => "They leave their noble.", economiaManda("economia-suddito", { "azione": "lascia" }));
	const mercante = economiaAzione("Make merchant", "economia/mercante", u => u.puoMercante,
		() => "They change trade and become merchants.", economiaManda("economia-mestiere", { "ruolo": "mercante" }));
	const notabile = economiaAzione("Make notable", "economia/notabile", u => u.puoNotabile,
		() => "They become notables.", economiaManda("economia-mestiere", { "ruolo": "notabile" }));
	const torna = economiaAzione("Revert", "economia/torna", u => u.carriera,
		() => "They go back to their previous trade. Nobles lose their title.", economiaManda("economia-mestiere", { "ruolo": "torna" }));
	const titolo = economiaAzione("Buy title", "economia/titolo", u => u.puoTitolo,
		() => "Each buys the noble title with their purse.", economiaManda("economia-titolo", {}));
	const nomina = economiaAzione("Make noble", "economia/nomina", u => u.aspiraTitolo,
		() => "The King makes them nobles, at no price.", economiaManda("economia-nomina", {}));

	const prima = ["Money", contentezza.concat(quote)];
	const pagaFila = ["Pay and food", paga.concat(razione)];

	if (gruppo === "guerrieri")
		return [prima, ["Arms", armi], pagaFila, ["Career", [giura, sciogli, notabile, torna, titolo, nomina]]];

	if (gruppo === "nobili")
	{
		// Convoca e tributo sono ordini del Re: valgono anche se il Re non e' tra le righe scelte.
		const re = () => g_PopoloElenco.filter(u => u.re);
		const ids = (l, campo) => l.reduce((a, u) => a.concat(u[campo]), []);
		return [prima, ["Arms", armi], ["Men", [
			economiaAzione("Recall", "economia/richiama", u => u.sudditi > 0,
				l => "All their men (" + l.reduce((a, u) => a + u.sudditi, 0) + ") return to their own noble.", economiaManda("economia-richiama", {})),
			economiaAzione("See guards", "economia/soldati", u => u.idGuardie.length,
				null, (unita, l) => economiaSelezionaSulCampo(ids(l, "idGuardie"))),
			economiaAzione("See slaves", "economia/schiavi", u => u.idSchiavi.length,
				null, (unita, l) => economiaSelezionaSulCampo(ids(l, "idSchiavi"))),
			economiaAzione("Buy slave", "economia/schiavo", u => u.puoSchiavo,
				() => "Each noble buys a slave with their purse.", economiaManda("economia-suddito", { "azione": "schiavo" })),
			economiaAzione("Summon to King", "economia/convoca", u => u.re,
				() => "All other nobles come to the King.", economiaManda("economia-re", { "azione": "convoca" }), re),
			economiaAzione("Tribute", "economia/tributo", u => u.re && !u.tributoFatto,
				() => "Each noble pays a quarter of their purse into the treasury.", economiaManda("economia-re", { "azione": "tributo" }), re)
		]], pagaFila];
	}

	if (gruppo === "lavoratori")
		return [prima, ["Work", [
			economiaAzione("To work!", "economia/lavoratori", u => u.fermo,
				() => "Idle ones go to gather the nearest resource (wood, metal, stone or food).", economiaManda("economia-mettilavoro", {})),
			economiaAzione("To the shop", "economia/artigiano", u => u.puoArtigiano,
				() => "They go to work in the nearest shop with room.", economiaManda("economia-artigiano", { "azione": "lavora" })),
			economiaAzione("Leave shop", "economia/torna", u => u.artigiano,
				() => "They stop being artisans.", economiaManda("economia-artigiano", { "azione": "smetti" })),
			mercante, notabile, titolo, nomina]], pagaFila, ["Loyalty", [giura, sciogli, torna]]];

	return [prima, ["Merchant", [
		economiaAzione("Auto route", "economia/rotta", u => !u.rottaAuto,
			() => "They pick the best market by themselves.", economiaManda("economia-rotta", { "automatico": true })),
		notabile, torna, titolo, nomina]], pagaFila, ["Loyalty", [giura, sciogli]]];
}

function economiaDisegnaAzioni(gruppo)
{
	const file = economiaFileAzioni(gruppo);
	const bersagli = economiaBersagli();
	for (let r = 0; r < 4; ++r)
	{
		const fila = file[r];
		Engine.GetGUIObjectByName("economiaFila" + r).caption = fila ? fila[0] : "";
		for (let i = 0; i < 7; ++i)
		{
			const nomeBottone = "economiaAz" + r + "_" + i;
			const bottone = Engine.GetGUIObjectByName(nomeBottone);
			const azione = fila && fila[1][i];
			bottone.hidden = !azione;
			if (!azione)
				continue;
			const adatti = (azione.chi ? azione.chi() : bersagli).filter(azione.adatto);
			bottone.caption = azione.nome + " ";
			bottone.enabled = adatti.length > 0;
			bottone.tooltip = azione.nome + ": " + (adatti.length ? "possible for " + adatti.length + ". " + (azione.costo ? azione.costo(adatti) : "") :
				"none of these can do it now.");
			Engine.GetGUIObjectByName(nomeBottone + "_icona").sprite = "stretched:" + (adatti.length ? "" : "grayscale:") + "session/icons/" + azione.icona + ".png";
			bottone.onPress = () => economiaChiediConferma(r, i);
		}
	}
}

function economiaChiediConferma(r, i)
{
	const azione = economiaFileAzioni(economiaGruppoNome())[r][1][i];
	const adatti = (azione.chi ? azione.chi() : economiaBersagli()).filter(azione.adatto);
	if (!adatti.length)
		return;
	// Le azioni che selezionano soltanto non hanno bisogno di conferma.
	if (!azione.costo)
	{
		azione.ordine(adatti.map(u => u.ent), adatti);
		return;
	}
	g_PopoloInAttesa = { "testo": azione.nome + " for " + adatti.length + (adatti.length === 1 ? " person. " : " people. ") + azione.costo(adatti),
		"fai": () => azione.ordine(adatti.map(u => u.ent), adatti) };
	economiaDisegnaPopolo();
}

function economiaConfermaAzione(si)
{
	const attesa = g_PopoloInAttesa;
	g_PopoloInAttesa = null;
	if (si && attesa)
		attesa.fai();
	// Si rilegge subito: l'effetto si vede al turno dopo.
	g_PopoloQuando = Date.now() - 600;
	economiaDisegnaPopolo();
}
