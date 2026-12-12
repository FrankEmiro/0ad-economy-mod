// Mod economia: scheda del singolo uomo, nella linguetta Popolo (tasto Alt+P, clic sulla barra della borsa o dall'elenco).
// La scheda segue la persona selezionata, cosi' i bottoni valgono per lei.

const ECONOMIA_NOMI_PAGA = { "ridotta": "Reduced", "normale": "Normal", "generosa": "Generous", "doppia": "Double" };
const ECONOMIA_NOMI_RAZIONE = { "scarsa": "Scant", "normale": "Normal", "abbondante": "Abundant" };
const ECONOMIA_EFFETTI_PAGA = {
	"ridotta": "Half pay. Mood -15.", "normale": "The pay of their role.",
	"generosa": "One and a half times pay. Mood +8.", "doppia": "Double pay. Mood +14."
};
const ECONOMIA_EFFETTI_RAZIONE = {
	"scarsa": "Half food: spends less. Mood -12.", "normale": "The food of their role.",
	"abbondante": "One and a half times food: spends more. Mood +8."
};
const ECONOMIA_NOMI_EDIFICI = { "campo": "campi", "magazzino": "magazzini", "mercato": "mercati" };

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.scheda"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.scheda", "Alt+P");
	Engine.ReloadHotkeys();
}

/** La persona mostrata: l'unica unita' selezionata, se e' una nostra persona. */
function economiaPersonaScelta()
{
	const scelti = g_Selection.toList();
	if (scelti.length !== 1)
		return null;
	const stato = GetEntityState(scelti[0]);
	return stato && stato.player === Engine.GetPlayerID() && stato.economia && stato.economia.umore !== null ? stato : null;
}

function economiaOrdinePersonale(ordine, valore)
{
	const stato = economiaPersonaScelta();
	if (stato)
		Engine.PostNetworkCommand({ "type": "economia-persona", "ordine": ordine, "valore": valore, "entities": [stato.id] });
}

function economiaSchedaGuarda()
{
	if (!economiaPersonaScelta())
		return;
	economiaChiudiRegno();
	economiaCambiaVisuale();
}

function economiaSchedaVai()
{
	const stato = economiaPersonaScelta();
	if (!stato || !stato.position)
		return;
	Engine.CameraMoveTo(stato.position.x, stato.position.z);
	economiaChiudiRegno();
}

function economiaAggiornaScheda()
{
	if (Engine.GetGUIObjectByName("economiaScheda").hidden)
		return;
	const oggetto = nome => Engine.GetGUIObjectByName(nome);
	const bottone = (nome, scritta, attivo, spiegazione) =>
	{
		const o = oggetto(nome);
		o.caption = scritta;
		o.enabled = !!attivo;
		o.tooltip = spiegazione || "";
	};
	// Il bottone della scelta in corso (paga, razione) diventa color oro.
	const scelta = (nome, presa) => economiaStileTasto(oggetto(nome), presa);
	const stato = economiaPersonaScelta();
	const dati = stato && stato.economia;
	const tipo = stato && GetTemplateData(stato.template).name;
	const nomeTipo = tipo ? tipo.specific || tipo.generic : "";

	oggetto("economiaSchedaNome").caption = dati ? dati.nome || nomeTipo : "Nobody selected";
	oggetto("economiaSchedaSotto").caption = !dati ? "Click a name in the list on the left." :
		dati.schiavo ? "Slave of " + dati.signoreNome :
		nomeTipo + "  -  " + dati.mestiere + "  -  " + dati.livello +
		(dati.casata !== null ? "  -  " + dati.casataNome : "") +
		(dati.legame ? "  -  " + { "guardia": "guard of ", "suddito": "subject of ", "schiavo": "slave of " }[dati.legame] + dati.signoreNome : "");

	oggetto("economiaSchedaStemma").hidden = !dati || dati.casata === null;
	if (dati && dati.casata !== null)
		oggetto("economiaSchedaStemma").sprite = "stretched:session/icons/casate/" + dati.casata + ".png";

	oggetto("economiaSchedaDati").caption = !dati ? "" : dati.schiavo ? [
		"No purse and no pay: the owner keeps them.",
		"Consumption per day: " + dati.cibo + " food, " + dati.legna + " wood",
		"Days without food: " + dati.fame + ", without wood: " + dati.freddo,
		dati.benNutrito ? "Well fed: defends the owner." : "Not well fed: does not defend the owner.",
		dati.inFuga ? "Has had enough: about to run away or rebel." : ""
	].join("\n") : [
		"Purse: " + dati.borsa + " denarii",
		"Fortune: " + dati.patrimonio,
		"Pay per day: " + dati.paga + (dati.mercenario ? " (mercenary)" : ""),
		"Consumption per day: " + dati.cibo + " food, " + dati.legna + " wood",
		"Shares: " + (Object.keys(dati.quotePer).map(k => dati.quotePer[k] + " " + ECONOMIA_NOMI_EDIFICI[k]).join(", ") || "none"),
		"Income collected: " + dati.rendite + "   Loot: " + dati.bottino,
		"Days without food: " + dati.fame + ", without wood: " + dati.freddo,
		dati.sudditi ? "Guards " + dati.sudditi.guardie + ", free " + dati.sudditi.liberi + ", slaves " + dati.sudditi.schiavi +
			" (max " + dati.sudditi.massimo + "). Estates: " + dati.feudi + " (fortresses " + dati.fortezze + ", villas " + dati.ville + ")" : "",
		dati.artigiano ? "Artisan (" + dati.artigiano.merce + "): " + "pieces made " + dati.artigiano.pezzi + ", " +
			(dati.artigiano.alLavoro ? "working" : "not working") : "",
		dati.cose.length ? "Bought: " + dati.cose.join(", ") : ""
	].filter(riga => riga).join("\n");

	const storia = dati ? dati.storia.slice().reverse() : [];
	const colonna = (titolo, f) => dati && dati.schiavo ? "" : [titolo, ...storia.map(r => "" + f(r))].join("\n");
	oggetto("economiaStoriaTitolo").hidden = !!(dati && dati.schiavo);
	const segno = n => n > 0 ? "+" + n : "" + n;
	oggetto("economiaStoriaGiorno").caption = colonna("Day", r => r.giorno);
	oggetto("economiaStoriaPaga").caption = colonna("Pay", r => segno(r.paga));
	oggetto("economiaStoriaSpese").caption = colonna("Expenses", r => segno(-r.spese));
	oggetto("economiaStoriaAltro").caption = colonna("Other", r => segno(r.altro));
	oggetto("economiaStoriaBorsa").caption = colonna("Purse", r => r.borsa);

	oggetto("economiaSchedaUmore").caption = !dati ? "" :
		'[color="' + ECONOMIA_COLORI_UMORE[dati.umoreChiave] + '"]Happiness ' + dati.umore + " (" + dati.umoreNome + ")[/color], heading to " + dati.umoreMeta + "\n" +
		(dati.umoreMotivi.map(m => m[0] + " " + (m[1] > 0 ? "+" : "") + m[1]).join(", ") || "Nothing weighs more or less.");

	for (const k in ECONOMIA_NOMI_PAGA)
	{
		bottone("economiaPaga_" + k, ECONOMIA_NOMI_PAGA[k], dati && !dati.schiavo, ECONOMIA_EFFETTI_PAGA[k]);
		scelta("economiaPaga_" + k, dati && !dati.schiavo && dati.pagaScelta === k);
	}
	for (const k in ECONOMIA_NOMI_RAZIONE)
	{
		bottone("economiaRazione_" + k, ECONOMIA_NOMI_RAZIONE[k], dati, ECONOMIA_EFFETTI_RAZIONE[k]);
		scelta("economiaRazione_" + k, dati && dati.razione === k);
	}

	const quanto = dati ? dati.passaggio : 10;
	bottone("economiaSchedaDai", "Give " + quanto, dati && !dati.schiavo, "From the treasury to their purse, with no effect on mood.");
	bottone("economiaSchedaTogli", "Take " + quanto, dati && dati.borsa, "From their purse to the treasury. Loses 1 mood point per 2 denarii.");
	bottone("economiaSchedaTutto", "Take all", dati && dati.borsa,
		dati ? "Takes " + dati.borsa + " denarii. Mood -" + Math.ceil(dati.borsa / 2) + "." : "");
	bottone("economiaSchedaDono", "Give " + (dati ? dati.dono : ""), dati && !dati.schiavo, "From the treasury to their purse. Happiness +10, once a day.");

	oggetto("economiaSchedaGuarda").enabled = !!dati;
	oggetto("economiaSchedaVai").enabled = !!dati;
	oggetto("economiaSchedaNota").caption = dati ? "Trade, title, shares and shop: icons in the panel at the bottom left." : "";
}
