// Mod economia: finestra "I miei uomini" (tasto Alt+U).
const ECONOMIA_RUOLI = {
	"civile": "Civilian", "fante": "Infantry", "cavaliere": "Cavalry", "campione": "Champion",
	"eroe": "Hero", "assedio": "Siege", "nave": "Ship", "elefante": "Elephant", "schiavo": "Slave"
};

var ECONOMIA_COLORI_UMORE = {
	"contento": "110 220 110", "tranquillo": "240 215 90", "scontento": "245 150 50", "rivolta": "240 80 70"
};

var g_EconomiaElencoPrima = "";
// Vero mentre l'elenco viene riscritto dal programma: in quel momento non e' un clic del giocatore.
var g_EconomiaElencoScrivo = false;

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.uomini"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.uomini", "Alt+U");
	Engine.ReloadHotkeys();
}

function economiaAggiornaUomini()
{
	if (Engine.GetGUIObjectByName("economiaUomini").hidden)
		return;
	const elenco = Engine.GuiInterfaceCall("EconomiaElenco") || [];
	const scelti = g_Selection.toList();
	const scelto = scelti.length === 1 ? "" + scelti[0] : "";
	const testo = JSON.stringify(elenco);
	// Si riscrive solo se qualcosa e' cambiato, per non far saltare la lista.
	if (testo === g_EconomiaElencoPrima)
	{
		economiaSegnaNellElenco(scelto);
		return;
	}
	g_EconomiaElencoPrima = testo;

	const lista = Engine.GetGUIObjectByName("economiaLista");
	const colonna = f => elenco.map(u => "" + f(u));
	g_EconomiaElencoScrivo = true;
	lista.list_uomo = colonna(u =>
	{
		const tipo = GetTemplateData(u.template).name;
		return u.nome || tipo.specific || tipo.generic;
	});
	lista.list_mestiere = colonna(u => u.mestiere + (u.avanza ? " (+)" : ""));
	lista.list_umore = colonna(u => u.umore === null ? "-" :
		'[color="' + ECONOMIA_COLORI_UMORE[u.umoreChiave] + '"]' + u.umore + " " + u.umoreNome + "[/color]");
	lista.list_borsa = colonna(u => u.borsa);
	lista.list = colonna(u => u.ent);
	g_EconomiaElencoScrivo = false;
	economiaSegnaNellElenco(scelto);

	const somma = campo => elenco.reduce((a, u) => a + u[campo], 0);
	const persone = elenco.filter(u => u.umore !== null);
	const medio = persone.length ? Math.round(persone.reduce((a, u) => a + u.umore, 0) / persone.length) : 0;
	Engine.GetGUIObjectByName("economiaUominiNota").caption =
		"Men: " + elenco.length + "   Average mood: " + medio + "   Yesterday's income: " + somma("renditaIeri") + " denarii\n" +
		"Click: their card on the right. Double click: go to them. (+) = can start a career";
}

/** Mette in evidenza nell'elenco l'uomo selezionato sul campo. */
function economiaSegnaNellElenco(ent)
{
	const lista = Engine.GetGUIObjectByName("economiaLista");
	const indice = lista.list.indexOf(ent);
	if (lista.selected === indice)
		return;
	g_EconomiaElencoScrivo = true;
	lista.selected = indice;
	g_EconomiaElencoScrivo = false;
}

/** Clic su una riga: l'uomo diventa quello selezionato (la scheda a destra segue lui), senza muovere la visuale. */
function economiaSceltoDallElenco()
{
	const lista = Engine.GetGUIObjectByName("economiaLista");
	if (g_EconomiaElencoScrivo || lista.selected < 0)
		return;
	const ent = +lista.list[lista.selected];
	if (!GetEntityState(ent))
		return;
	g_Selection.reset();
	g_Selection.addList([ent]);
	economiaAggiornaScheda();
}

function economiaVaiDalUomo()
{
	const lista = Engine.GetGUIObjectByName("economiaLista");
	if (lista.selected < 0)
		return;
	const ent = +lista.list[lista.selected];
	const stato = GetEntityState(ent);
	if (!stato || !stato.position)
		return;
	g_Selection.reset();
	g_Selection.addList([ent]);
	Engine.CameraMoveTo(stato.position.x, stato.position.z);
	economiaChiudiRegno();
}
