// Mod economia: linguetta "Politica" della finestra Regno: le cariche dei nobili e le leggi.
// L'ordine deve corrispondere a quello delle schede in strumenti/crea_finestra_regno.py.
const ECONOMIA_NOMI_LEGGI = [["pane", "free bread"], ["leva", "compulsory conscription"], ["liberta", "freedom for slaves"]];
var g_EconomiaVediLeggi = false;
const ECONOMIA_NOMI_CARICHE = [["tesoriere", "Treasurer"], ["generale", "General"], ["giudice", "Judge"]];

var g_EconomiaPoliticaQuando = 0;
var g_EconomiaPolitica = null;
var g_EconomiaNobileScelto = 0;
var g_EconomiaNobiliScrivo = false;
var g_EconomiaNobiliPrima = "";

function economiaAggiornaPolitica()
{
	if (Engine.GetGUIObjectByName("economiaPolitica").hidden || Date.now() - g_EconomiaPoliticaQuando < 500)
		return;
	g_EconomiaPoliticaQuando = Date.now();
	g_EconomiaPolitica = Engine.GuiInterfaceCall("EconomiaPolitica") || { "nobili": [], "cariche": [] };
	const nobili = g_EconomiaPolitica.nobili;
	if (!nobili.some(n => n.ent === g_EconomiaNobileScelto))
		g_EconomiaNobileScelto = nobili.length ? nobili[0].ent : 0;
	const nomeCarica = id => (ECONOMIA_NOMI_CARICHE.find(c => c[0] === id) || ["", "-"])[1];

	const lista = Engine.GetGUIObjectByName("economiaNobili");
	const testo = JSON.stringify(nobili);
	g_EconomiaNobiliScrivo = true;
	// Si riscrive solo se qualcosa e' cambiato, per non far saltare la lista.
	if (testo !== g_EconomiaNobiliPrima)
	{
		g_EconomiaNobiliPrima = testo;
		const colonna = f => nobili.map(n => "" + f(n));
		lista.list_nobile = colonna(n => n.nome);
		lista.list_umore = colonna(n => '[color="' + ECONOMIA_COLORI_UMORE[n.umoreChiave] + '"]' + n.umore + " " + n.umoreNome + "[/color]");
		lista.list_carica = colonna(n => nomeCarica(n.carica));
		lista.list_sudditi = colonna(n => n.sudditi);
		lista.list = colonna(n => n.ent);
	}
	lista.selected = nobili.findIndex(n => n.ent === g_EconomiaNobileScelto);
	g_EconomiaNobiliScrivo = false;

	const scelto = nobili.find(n => n.ent === g_EconomiaNobileScelto);
	Engine.GetGUIObjectByName("economiaPoliticaNota").caption = nobili.length ?
		"1. Click a noble in the list.  2. Press \"Give office\" on the right.\n" +
		"Whoever holds an office is happier; the other nobles become envious.\n" +
		"The office yields nothing if its holder is unhappy (below 40).\nDouble click: go to them." :
		"You have no nobles yet.\nA rich notable can buy the title, or the King can appoint one.";

	const mio = Engine.GetPlayerID() > 0 && Engine.GetPlayerID() === g_ViewedPlayer;
	Engine.GetGUIObjectByName("economiaCariche").hidden = g_EconomiaVediLeggi;
	Engine.GetGUIObjectByName("economiaLeggi").hidden = !g_EconomiaVediLeggi;
	Engine.GetGUIObjectByName("economiaVediCariche").caption = "Offices of the realm";
	Engine.GetGUIObjectByName("economiaVediLeggi").caption = "Laws";
	economiaStileTasto(Engine.GetGUIObjectByName("economiaVediLeggi"), g_EconomiaVediLeggi);
	economiaStileTasto(Engine.GetGUIObjectByName("economiaVediCariche"), !g_EconomiaVediLeggi);
	ECONOMIA_NOMI_LEGGI.forEach(([id], i) =>
	{
		const legge = (g_EconomiaPolitica.leggi || []).find(l => l.id === id) || { "attiva": false, "attesa": 0 };
		Engine.GetGUIObjectByName("economiaLeggeStato" + i).caption =
			(legge.attiva ? coloredText("In force", "159 217 122") : coloredText("Not in force", "170 160 140")) +
			(legge.attesa ? "\nYou can change it in " + legge.attesa + " seconds." : "");
		const cambia = Engine.GetGUIObjectByName("economiaLeggeCambia" + i);
		cambia.caption = legge.attiva ? "Repeal the law" : "Pass the law";
		cambia.enabled = mio && !legge.attesa;
		cambia.tooltip = id === "liberta" && !legge.attiva ? "All your slaves become free at once, forever." : "";
	});
	ECONOMIA_NOMI_CARICHE.forEach(([id, nome], i) =>
	{
		const carica = g_EconomiaPolitica.cariche.find(c => c.id === id);
		const titolare = carica && nobili.find(n => n.ent === carica.ent);
		Engine.GetGUIObjectByName("economiaCaricaChi" + i).caption = !titolare ? coloredText("Nobody", "170 160 140") :
			"Held by " + titolare.nome + " (" + titolare.casata + ")\n" +
			(carica.attiva ? coloredText("Working", "159 217 122") : coloredText("Not working: unhappy", "238 141 107"));
		const dai = Engine.GetGUIObjectByName("economiaCaricaDai" + i);
		dai.caption = !scelto ? "Give office" :
			titolare && titolare.ent === scelto.ent ? scelto.nome + " already holds this office" : "Give office to " + scelto.nome;
		dai.enabled = mio && !!scelto && (!titolare || titolare.ent !== scelto.ent);
		dai.tooltip = titolare && scelto && titolare.ent !== scelto.ent ? titolare.nome + " loses the post and takes offence." : "";
		const togli = Engine.GetGUIObjectByName("economiaCaricaTogli" + i);
		togli.enabled = mio && !!titolare;
		togli.tooltip = titolare ? titolare.nome + " takes offence" + (id === "giudice" ? " molto." : ".") : "";
	});
}

function economiaSceltoNobile()
{
	const lista = Engine.GetGUIObjectByName("economiaNobili");
	if (g_EconomiaNobiliScrivo || lista.selected < 0)
		return;
	g_EconomiaNobileScelto = +lista.list[lista.selected];
	g_EconomiaPoliticaQuando = 0;
}

function economiaVaiDalNobile()
{
	const stato = GetEntityState(g_EconomiaNobileScelto);
	if (!stato || !stato.position)
		return;
	g_Selection.reset();
	g_Selection.addList([g_EconomiaNobileScelto]);
	Engine.CameraMoveTo(stato.position.x, stato.position.z);
	economiaChiudiRegno();
}

function economiaOrdineCarica(indice, nobile)
{
	if (Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-carica", "carica": ECONOMIA_NOMI_CARICHE[indice][0], "nobile": nobile });
	g_EconomiaPoliticaQuando = 0;
}

function economiaDaiCarica(indice)
{
	if (g_EconomiaNobileScelto)
		economiaOrdineCarica(indice, g_EconomiaNobileScelto);
}

function economiaTogliCarica(indice)
{
	economiaOrdineCarica(indice, 0);
}

function economiaVediLeggi(leggi)
{
	g_EconomiaVediLeggi = leggi;
	g_EconomiaPoliticaQuando = 0;
}

function economiaCambiaLegge(indice)
{
	const id = ECONOMIA_NOMI_LEGGI[indice][0];
	const legge = g_EconomiaPolitica && (g_EconomiaPolitica.leggi || []).find(l => l.id === id);
	if (legge && Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-legge", "legge": id, "attiva": !legge.attiva });
	g_EconomiaPoliticaQuando = 0;
}
