// Mod economia: la finestra unica "Regno". I vecchi tasti (Alt+E, Alt+R, Alt+O, Alt+U, Alt+P)
// aprono direttamente la linguetta giusta; premuti di nuovo la chiudono.

// [nome della linguetta, oggetto del suo contenuto, tasto]. Un tasto vuoto: si apre solo col mouse.
const ECONOMIA_LINGUETTE = [
	["Treasury", "economiaRegistro", "Alt+E"],
	["Trade", "economiaPiazze", "Alt+R"],
	["Production", "economiaMagazzino", "Alt+O"],
	["People", "economiaUomini", "Alt+U"],
	["Politics", "economiaPolitica", ""],
	["Morale", "economiaMorale", ""]];

var g_EconomiaLinguetta = 0;
var g_EconomiaRegnoQuando = 0;

function economiaApriRegno(indice)
{
	const finestra = Engine.GetGUIObjectByName("economiaRegno");
	if (!finestra.hidden && g_EconomiaLinguetta === indice)
		economiaChiudiRegno();
	else
		economiaScegliScheda(indice);
}

function economiaScegliScheda(indice)
{
	g_EconomiaLinguetta = indice;
	Engine.GetGUIObjectByName("economiaRegno").hidden = false;
	ECONOMIA_LINGUETTE.forEach(([, contenuto], i) => { Engine.GetGUIObjectByName(contenuto).hidden = i !== indice; });
	Engine.GetGUIObjectByName("economiaScheda").hidden = ECONOMIA_LINGUETTE[indice][1] !== "economiaUomini";
	g_EconomiaRegnoQuando = 0;
	g_EconomiaCittaQuando = 0;
	g_EconomiaElencoPrima = "";
	g_EconomiaPoliticaQuando = 0;
	g_EconomiaMoraleQuando = 0;
	economiaAggiornaRegno();
	economiaAggiornaRegistro();
	economiaAggiornaCitta();
	economiaAggiornaMerci();
	economiaAggiornaUomini();
	economiaAggiornaScheda();
	economiaAggiornaPolitica();
	economiaAggiornaMorale();
}

function economiaChiudiRegno()
{
	Engine.GetGUIObjectByName("economiaRegno").hidden = true;
	for (const [, contenuto] of ECONOMIA_LINGUETTE)
		Engine.GetGUIObjectByName(contenuto).hidden = true;
	Engine.GetGUIObjectByName("economiaScheda").hidden = true;
}

/** Intestazione (cassa e guadagno di oggi) e linguette. */
function economiaAggiornaRegno()
{
	if (Engine.GetGUIObjectByName("economiaRegno").hidden || Date.now() - g_EconomiaRegnoQuando < 500)
		return;
	g_EconomiaRegnoQuando = Date.now();
	const giocatore = GetSimState().players[g_ViewedPlayer];
	const cassa = giocatore && giocatore.economiaCassa;
	let testo = "";
	if (cassa)
	{
		const ora = Math.floor(giocatore.resourceCounts.denari || 0);
		const oggi = cassa.oggi ? Math.round(ora - cassa.oggi.inizio) : 0;
		testo = coloredText("Treasury: " + ora + " denarii", "240 200 75") + "     " +
			coloredText((oggi > 0 ? "+" : "") + oggi + " today", oggi < 0 ? "238 141 107" : "159 217 122");
	}
	Engine.GetGUIObjectByName("economiaRegnoCassa").caption = testo;
	ECONOMIA_LINGUETTE.forEach(([nome, , tasto], i) =>
	{
		const bottone = Engine.GetGUIObjectByName("economiaLinguetta" + i);
		const scritta = tasto ? nome + "  (" + tasto + ")" : nome;
		bottone.caption = scritta;
		economiaStileTasto(bottone, i === g_EconomiaLinguetta);
	});
}

function economiaMostraRegistro()
{
	economiaApriRegno(0);
}

function economiaMostraCitta()
{
	economiaApriRegno(1);
}

function economiaMostraMerci()
{
	economiaApriRegno(2);
}

function economiaMostraUomini()
{
	economiaApriRegno(3);
}

/** La scheda di una persona sta nella linguetta Popolo, a destra dell'elenco. */
function economiaMostraScheda()
{
	// La scheda si vede solo nella vista "Tutti".
	if (g_PopoloGruppo)
	{
		economiaScegliGruppo(0);
		economiaScegliScheda(3);
	}
	else
		economiaApriRegno(3);
}
