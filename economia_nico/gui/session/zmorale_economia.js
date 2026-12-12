// Mod economia: linguetta "Morale" della finestra Regno e scelta delle faccine sopra gli uomini.
// Il morale di ogni gruppo e' la media delle contentezze; la scelta delle faccine cambia solo cosa vedi tu.
// Tasti: Alt+I cambia modo (solo problemi -> tutte -> spente), Alt+A cambia la categoria.

const ECONOMIA_MODI_FACCINE = ["Off", "Problems only", "All"];
const ECONOMIA_GRUPPI_FACCINE = [["tutti", "All"], ["guerrieri", "Warriors"], ["lavoratori", "Workers"], ["mercanti", "Merchants"], ["nobili", "Nobles"]];
const ECONOMIA_NOMI_MORALE = { "guerrieri": "Warriors", "lavoratori": "Workers", "mercanti": "Merchants", "nobili": "Nobles" };
const ECONOMIA_FASCE_MORALE = ["contento", "tranquillo", "scontento", "rivolta"];

for (const [nome, tasto] of [["faccinemodo", "Alt+I"], ["faccinegruppo", "Alt+A"]])
	if (!Engine.ConfigDB_GetValue("user", "hotkey.economia." + nome))
	{
		Engine.ConfigDB_CreateValue("user", "hotkey.economia." + nome, tasto);
		Engine.ReloadHotkeys();
	}

var g_EconomiaModoFaccine = 1;      // all'inizio: solo i problemi
var g_EconomiaGruppoFaccine = 0;
var g_EconomiaMoraleQuando = 0;

function economiaLeggiFaccine()
{
	const modo = parseInt(Engine.ConfigDB_GetValue("user", "economia.faccine.modo"), 10);
	const gruppo = parseInt(Engine.ConfigDB_GetValue("user", "economia.faccine.gruppo"), 10);
	g_EconomiaModoFaccine = modo >= 0 && modo < ECONOMIA_MODI_FACCINE.length ? modo : 1;
	g_EconomiaGruppoFaccine = gruppo >= 0 && gruppo < ECONOMIA_GRUPPI_FACCINE.length ? gruppo : 0;
}

/** Dice alla grafica cosa mostrare. Non cambia la partita. */
function economiaApplicaFaccine()
{
	Engine.GuiInterfaceCall("EconomiaFaccine", {
		"modo": g_EconomiaModoFaccine,
		"gruppo": ECONOMIA_GRUPPI_FACCINE[g_EconomiaGruppoFaccine][0]
	});
}

function economiaImpostaFaccine(modo, gruppo, avvisa)
{
	if (modo !== null)
		g_EconomiaModoFaccine = modo;
	if (gruppo !== null)
		g_EconomiaGruppoFaccine = gruppo;
	Engine.ConfigDB_CreateAndSaveValue("user", "economia.faccine.modo", "" + g_EconomiaModoFaccine);
	Engine.ConfigDB_CreateAndSaveValue("user", "economia.faccine.gruppo", "" + g_EconomiaGruppoFaccine);
	economiaApplicaFaccine();
	if (avvisa && Engine.GetPlayerID() > 0)
		g_NotificationsTypes.aichat({ "message": "Faces: " + ECONOMIA_MODI_FACCINE[g_EconomiaModoFaccine].toLowerCase() +
			(g_EconomiaModoFaccine ? " (" + ECONOMIA_GRUPPI_FACCINE[g_EconomiaGruppoFaccine][1].toLowerCase() + ")" : "") + "." }, Engine.GetPlayerID());
	g_EconomiaMoraleQuando = 0;
	economiaAggiornaMorale();
}

function economiaCambiaModoFaccine()
{
	// Solo problemi -> tutte -> spente -> solo problemi
	economiaImpostaFaccine({ 1: 2, 2: 0, 0: 1 }[g_EconomiaModoFaccine], null, true);
}

function economiaCambiaGruppoFaccine()
{
	economiaImpostaFaccine(g_EconomiaModoFaccine || 1, (g_EconomiaGruppoFaccine + 1) % ECONOMIA_GRUPPI_FACCINE.length, true);
}

// All'avvio della partita si rimettono le scelte fatte l'ultima volta.
{
	const avvia = () =>
	{
		unregisterSimulationUpdateHandler(avvia);
		economiaLeggiFaccine();
		economiaApplicaFaccine();
	};
	registerSimulationUpdateHandler(avvia);
}

function economiaTestoPiuMeno(contenti, scontenti)
{
	const parti = [];
	if (contenti)
		parti.push(coloredText(contenti + (contenti === 1 ? " happy " : " happy ") + "+10%", "159 217 122"));
	if (scontenti)
		parti.push(coloredText(scontenti + (scontenti === 1 ? " unhappy " : " unhappy ") + "-15%", "238 141 107"));
	return parti.join("   ");
}

function economiaAggiornaMorale()
{
	const finestra = Engine.GetGUIObjectByName("economiaMorale");
	if (finestra.hidden || Date.now() - g_EconomiaMoraleQuando < 1000)
		return;
	g_EconomiaMoraleQuando = Date.now();
	const dati = Engine.GuiInterfaceCall("EconomiaMorale") || [];
	ECONOMIA_NOMI_MORALE_LISTA.forEach((nome, i) =>
	{
		const g = dati.find(d => d.gruppo === nome) || { "n": 0, "media": 0, "fascia": "tranquillo", "fasce": {}, "soldati": {}, "pesa": [], "aiuta": [] };
		const colore = ECONOMIA_COLORI_UMORE[g.fascia];
		Engine.GetGUIObjectByName("economiaMoraleNome" + i).caption = ECONOMIA_NOMI_MORALE[nome];
		Engine.GetGUIObjectByName("economiaMoraleSub" + i).caption = g.n ? g.n + (g.n === 1 ? " person" : " people") : "none";
		const barra = Engine.GetGUIObjectByName("economiaMoraleBarra" + i);
		barra.hidden = !g.n;
		barra.size = "0 0 " + Math.round(3 * Math.max(2, g.media)) + " 100%";
		barra.sprite = "color:" + colore + " 255";
		Engine.GetGUIObjectByName("economiaMoraleVal" + i).caption = g.n ? g.media + " / 100" : "-";
		ECONOMIA_FASCE_MORALE.forEach((fascia, k) =>
			Engine.GetGUIObjectByName("economiaMoraleN" + i + "_" + k).caption = "" + (g.fasce[fascia] || 0));
		// Effetti: lavoro per tutti, colpo solo per i soldati semplici.
		const lavoro = economiaTestoPiuMeno(g.fasce.contento || 0, (g.fasce.scontento || 0) + (g.fasce.rivolta || 0));
		let effetto = nome === "guerrieri" || nome === "lavoratori" ?
			(lavoro ? "Work and construction: " + lavoro : "No effect on work now.") : (nome === "mercanti" ? "No direct effect: if in revolt they leave." :
				"They count as people: if unhappy they rebel.");
		if (nome === "guerrieri")
		{
			const s = g.soldati || {};
			effetto += "\n" + (s.contento || s.scontento || s.rivolta ?
				"Soldiers' strike: " + [s.contento ? coloredText(s.contento + " happy +5%", "159 217 122") : "", s.scontento ? coloredText(s.scontento + " unhappy -10%", "238 141 107") : "",
					s.rivolta ? coloredText(s.rivolta + " in revolt -20%", "238 141 107") : ""].filter(x => x).join("   ") : "Soldiers' strike: unchanged.");
		}
		Engine.GetGUIObjectByName("economiaMoraleEff" + i).caption = effetto;
		const voci = lista => lista.map(([testo, punti]) => testo + " " + (punti > 0 ? "+" : "") + punti).join(", ") || "nothing important";
		Engine.GetGUIObjectByName("economiaMoralePesa" + i).caption = g.n ?
			coloredText("Weighs most: ", "238 141 107") + voci(g.pesa) + "\n" + coloredText("Helps: ", "159 217 122") + voci(g.aiuta) : "";
	});
	ECONOMIA_MODI_FACCINE.forEach((nome, i) =>
	{
		const b = Engine.GetGUIObjectByName("economiaFaccineModo" + i);
		b.caption = nome;
		economiaStileTasto(b, i === g_EconomiaModoFaccine);
	});
	ECONOMIA_GRUPPI_FACCINE.forEach(([, nome], i) =>
	{
		const b = Engine.GetGUIObjectByName("economiaFaccineGruppo" + i);
		b.caption = nome;
		economiaStileTasto(b, i === g_EconomiaGruppoFaccine);
	});
}

const ECONOMIA_NOMI_MORALE_LISTA = ["guerrieri", "lavoratori", "mercanti", "nobili"];
