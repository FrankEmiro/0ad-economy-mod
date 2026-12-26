// Mod economia: la finestra della trattativa. Si apre dal bottone "Tratta" oppure da sola, quando arriva una proposta.

var g_TrattativaImporto = 100;
var g_TrattativaMassimo = 5000;
var g_TrattativaQuando = 0;
var g_TrattativaScelta = 0;     // l'ambasciatore di cui si parla
var g_TrattativaVista = 0;      // ultima proposta per cui la finestra si e' aperta da sola

function economiaAmbasciatoreOrdine(azione, altro)
{
	const scelto = g_Selection.toList()[0];
	if (Engine.GetPlayerID() > 0 && (altro || scelto))
		Engine.PostNetworkCommand(Object.assign({ "type": "economia-ambasciatore", "target": scelto, "azione": azione }, altro));
	g_TrattativaQuando = 0;
}

function economiaApriTrattativa()
{
	const scelto = g_Selection.toList()[0];
	if (!scelto || !GetEntityState(scelto)?.economiaAmbasciatore)
		return;
	g_TrattativaScelta = scelto;
	g_TrattativaQuando = 0;
	Engine.GetGUIObjectByName("economiaFinestraTrattativa").hidden = false;
	economiaAggiornaTrattativa();
}

function economiaChiudiTrattativa()
{
	Engine.GetGUIObjectByName("economiaFinestraTrattativa").hidden = true;
}

function economiaCambiaImporto(delta)
{
	g_TrattativaImporto = Math.max(10, Math.min(g_TrattativaMassimo, g_TrattativaImporto + delta));
	g_TrattativaQuando = 0;
	economiaAggiornaTrattativa();
}

function economiaAggiornaTrattativa()
{
	const io = Engine.GetPlayerID();
	if (io < 1 || Date.now() - g_TrattativaQuando < 500)
		return;
	g_TrattativaQuando = Date.now();
	const finestra = Engine.GetGUIObjectByName("economiaFinestraTrattativa");
	const dati = Engine.GuiInterfaceCall("EconomiaTrattative");
	g_TrattativaMassimo = dati.massimo;

	// Una proposta a cui devo rispondere ha la precedenza e apre la finestra una volta sola.
	const nuova = dati.elenco.find(a => a.proposta && a.proposta.tocca === io && a.proposta.numero > g_TrattativaVista);
	if (nuova)
	{
		g_TrattativaVista = nuova.proposta.numero;
		g_TrattativaScelta = nuova.ent;
		g_TrattativaImporto = nuova.proposta.importo;
		finestra.hidden = false;
	}
	if (finestra.hidden)
		return;
	const ambasciatore = dati.elenco.find(a => a.ent === g_TrattativaScelta);
	if (!ambasciatore)
	{
		economiaChiudiTrattativa();
		return;
	}
	const mio = ambasciatore.padrone === io;
	const altro = mio ? ambasciatore.ospite : ambasciatore.padrone;
	const nome = altro > 0 ? colorizePlayernameByID(altro) : "";
	const proposta = ambasciatore.proposta;
	const denari = importo => coloredText(importo + " denarii", "240 200 75");
	let testo = "";
	let nota = "";
	// Ogni bottone: [scritta, suggerimento, azione, si puo' premere]
	let bottoni = [null, null, null];
	let scelta = false;
	const ordine = (azione, numero) => () => economiaAmbasciatoreOrdine(azione,
		{ "target": ambasciatore.ent, "importo": g_TrattativaImporto, "numero": numero });

	if (proposta && proposta.tocca === io)
	{
		const pago = proposta.paga === io;
		testo = nome + (pago ? " asks you for " : " offers you ") + denari(proposta.importo) + ".";
		nota = "You have " + proposta.resta + " seconds to answer.";
		scelta = true;
		bottoni = [
			["Accept", pago ? "You pay at once from the treasury." : "You receive the denarii in the treasury at once.", ordine("accetta", proposta.numero), !pago || dati.cassa >= proposta.importo],
			["Refuse", "The negotiation ends, the ambassador stays.", ordine("rifiuta", proposta.numero), true],
			["Counter", "Propose the amount written above: the other side will answer.", ordine("rilancia", proposta.numero), g_TrattativaImporto !== proposta.importo]
		];
	}
	else if (proposta)
	{
		testo = (proposta.paga === io ? "You offered " : "You asked for ") + denari(proposta.importo) + ". " + "Waiting for the answer of " + nome + ".";
		nota = "The proposal expires in " + proposta.resta + " seconds.";
		bottoni[1] = ["Withdraw", "Cancel the proposal.", ordine("ritira", proposta.numero), true];
	}
	else if (!mio)
	{
		testo = "Ambassador of " + nome + ": no proposal for now.";
		bottoni[1] = ["Expel", "He has 30 seconds to leave your land.", ordine("espelli"), !ambasciatore.espulso];
	}
	else if (ambasciatore.espulso)
		testo = "Expelled by " + nome + ": you have " + ambasciatore.espulso + " seconds to leave their land.";
	else if (!ambasciatore.ospite)
		testo = "Bring him into an enemy's land, near their civic centre: there he is neutral and can negotiate.";
	else if (!ambasciatore.neutrale)
		testo = nome + " does not receive your ambassador: he can be killed here.";
	else if (!ambasciatore.vicino)
		testo = "He is neutral in the land of " + nome + ". Bring him closer to the civic centre to negotiate.";
	else
	{
		testo = "How much do you want to negotiate with " + nome + "? Denarii move only if they accept.";
		scelta = true;
		bottoni[0] = ["Offer", "You give the denarii, if they accept.", ordine("dai"), dati.cassa >= g_TrattativaImporto];
		bottoni[2] = ["Ask", "They give you the denarii, if they accept.", ordine("chiedi"), true];
	}

	Engine.GetGUIObjectByName("economiaTrattativaTesto").caption = testo;
	Engine.GetGUIObjectByName("economiaTrattativaCassa").caption = "Your treasury: " + denari(dati.cassa);
	Engine.GetGUIObjectByName("economiaTrattativaScelta").hidden = !scelta;
	Engine.GetGUIObjectByName("economiaTrattativaImporto").caption = "" + g_TrattativaImporto;
	Engine.GetGUIObjectByName("economiaTrattativaNota").caption = nota;
	["A", "B", "C"].forEach((lettera, i) =>
	{
		const bottone = Engine.GetGUIObjectByName("economiaTrattativa" + lettera);
		bottone.hidden = !bottoni[i];
		if (!bottoni[i])
			return;
		bottone.caption = bottoni[i][0];
		bottone.tooltip = bottoni[i][1];
		bottone.onPress = bottoni[i][2];
		bottone.enabled = bottoni[i][3];
	});
}
