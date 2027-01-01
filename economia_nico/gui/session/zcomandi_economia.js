// Mod economia: i bottoni delle unita' sono icone nel pannello di sinistra (sopra le posture).
// Il testo e la logica di ogni bottone restano in selection_details_economia.js: qui si dispongono e si disegnano.
// Ordine fisso per tema: sempre, armi, denaro, mestiere, nobile e Re, prete e drago, sui nemici.
const ECONOMIA_COMANDI = ["economiaReclutaBottone", "economiaSchedaBottone", "economiaSchiera", "economiaFuocoBottone", "economiaBomba", "economiaEsplodi", "economiaAlberoBottone", "economiaSpada", "economiaLancia", "economiaScudo", "economiaArco", "economiaDono", "economiaPrelevaBottone", "economiaPrelevaTutto", "economiaInvesti_campo", "economiaInvesti_magazzino", "economiaInvesti_mercato", "economiaMestiere_mercante", "economiaMestiere_notabile", "economiaTitolo", "economiaMestiere_torna", "economiaArtigiano", "economiaSuddito", "economiaRotta", "economiaBottega", "economiaProd1", "economiaProd2", "economiaProd3", "economiaProd4", "economiaProd5", "economiaProdChiudi", "economiaMix1", "economiaMix2", "economiaMix3", "economiaMix4", "economiaArmate", "economiaArmateRichiama", "economiaPilota", "economiaPilotaLav", "economiaPilotaGuer", "economiaPilotaPreset", "economiaPilotaMil", "economiaPilotaCom", "economiaPilotaMat", "economiaPilotaCib", "economiaSchiavo", "economiaNobile_centro", "economiaNobile_richiama", "economiaNobile_soldati", "economiaNobile_schiavi", "economiaNomina", "economiaRe_convoca", "economiaRe_tributo", "economiaIncantaBottone", "economiaDragoBottone", "economiaDragoVola", "economiaDragoCammina", "economiaCorrompi", "economiaAmbTratta", "economiaAmbTradisci", "economiaAmbEspelli"];
const ECONOMIA_COMANDI_ICONE = {"economiaReclutaBottone":"soldati","economiaSchedaBottone":"scheda","economiaFuocoBottone":"fuoco","economiaBomba":"bomba","economiaEsplodi":"esplodi","economiaSpada":"spada","economiaLancia":"lancia","economiaScudo":"scudo","economiaArco":"arco","economiaAlberoBottone":"albero","economiaIncantaBottone":"incanta","economiaDragoBottone":"drago","economiaDragoVola":"vola","economiaDragoCammina":"cammina","economiaBottega":"bottega","economiaMix1":"bottega","economiaMix2":"bottega","economiaMix3":"bottega","economiaMix4":"bottega","economiaPrelevaBottone":"preleva","economiaPrelevaTutto":"tutto","economiaDono":"dono","economiaInvesti_campo":"campo","economiaInvesti_magazzino":"magazzino","economiaInvesti_mercato":"mercato","economiaMestiere_mercante":"mercante","economiaMestiere_notabile":"notabile","economiaMestiere_torna":"torna","economiaTitolo":"titolo","economiaRotta":"rotta","economiaArmate":"soldati","economiaArmateRichiama":"richiama","economiaPilota":"pilota","economiaPilotaLav":"lavoratori","economiaPilotaGuer":"guerrieri","economiaPilotaPreset":"pilota","economiaPilotaMil":"spada","economiaPilotaCom":"mercato","economiaPilotaMat":"magazzino","economiaPilotaCib":"campo","economiaSchiavo":"schiavo","economiaSuddito":"suddito","economiaNobile_centro":"magazzino","economiaNobile_richiama":"richiama","economiaSchiera":"","economiaNobile_soldati":"soldati","economiaNobile_schiavi":"schiavi","economiaArtigiano":"artigiano","economiaCorrompi":"corrompi","economiaNomina":"nomina","economiaRe_convoca":"convoca","economiaRe_tributo":"tributo","economiaAmbTratta":"tratta","economiaAmbTradisci":"tradisci","economiaAmbEspelli":"espelli"};

// Icone che cambiano da sole (le botteghe mostrano cio' che producono): nome del bottone -> percorso sotto session/icons.
var g_EconomiaIconeDinamiche = { "economiaSchiera": "formations/box.png" };

// Pagine del pannello: 15 bottoni per pagina (3 righe); se i nostri bottoni sono di piu' o non ci stanno con le formazioni, si sfogliano.
var g_EconomiaPagina = 0; // 0..: pagine dei nostri bottoni; l'ultima e' quella delle formazioni (se ci sono)
var g_EconomiaOltre = []; // bottoni nascosti da noi perche' stanno in un'altra pagina
function economiaCambiaPagina(verso)
{
	g_EconomiaPagina = Math.max(0, g_EconomiaPagina + (verso === undefined ? 1 : verso));
	economiaDisponiComandi(verso === undefined);
}

function economiaDisponiComandi(giro)
{
	const contenitore = Engine.GetGUIObjectByName("economiaComandi");
	if (!contenitore)
		return;
	for (const nome of g_EconomiaOltre)
		Engine.GetGUIObjectByName(nome).hidden = false;
	g_EconomiaOltre = [];
	let formazioni = 0;
	for (let i = 0; i < 15; ++i)
		if (!Engine.GetGUIObjectByName("unitFormationButton[" + i + "]").hidden)
			++formazioni;
	let visibili = 0;
	for (const nome of ECONOMIA_COMANDI)
		if (!Engine.GetGUIObjectByName(nome).hidden)
			++visibili;
	const righeFormazioni = Math.ceil(formazioni / 5), righeNostre = Math.ceil(visibili / 5);
	// Il pannello ha spazio per 3 righe da 38 (sopra le posture).
	const insieme = righeFormazioni + righeNostre <= 3;
	const pagina = Engine.GetGUIObjectByName("economiaPagina");
	const formPanel = Engine.GetGUIObjectByName("unitFormationPanel");
	let sopra = 0, daIndice = 0, aIndice = visibili;
	if (visibili == 0 || insieme)
	{
		pagina.hidden = true;
		formPanel.size = { "left": 6, "top": 6, "right": 0, "bottom": 0, "rright": 100, "rbottom": 100 };
		sopra = righeFormazioni * 38;
		contenitore.hidden = false;
	}
	else
	{
		const pagineNostre = Math.ceil(visibili / 15);
		const totale = pagineNostre + (formazioni > 0 ? 1 : 0);
		if (giro && g_EconomiaPagina >= totale)
			g_EconomiaPagina = 0;
		g_EconomiaPagina = Math.min(g_EconomiaPagina, totale - 1);
		const suFormazioni = formazioni > 0 && g_EconomiaPagina == totale - 1;
		pagina.hidden = false;
		pagina.caption = suFormazioni ? "< Commands" : (formazioni > 0 && g_EconomiaPagina == totale - 2 ? "Formations >" : "More " + (g_EconomiaPagina + 1) + "/" + pagineNostre + " >");
		pagina.tooltip = "There is no room for all buttons at once: click here (or use the mouse wheel on the panel) to see the unit's other commands and the formations.";
		// Il gioco rimostra da solo il pannello delle formazioni: per nasconderlo lo si sposta fuori schermo.
		formPanel.size = { "left": 6, "top": suFormazioni ? 6 : 3000, "right": 0, "bottom": 0, "rright": 100, "rbottom": 100 };
		contenitore.hidden = suFormazioni;
		daIndice = g_EconomiaPagina * 15;
		aIndice = daIndice + 15;
	}
	contenitore.size = { "left": 6, "top": 6 + sopra, "right": -4, "bottom": -46, "rright": 100, "rbottom": 100 };
	let n = 0, k = 0;
	for (const nome of ECONOMIA_COMANDI)
	{
		const bottone = Engine.GetGUIObjectByName(nome);
		if (bottone.hidden)
			continue;
		if (k < daIndice || k >= aIndice)
		{
			++k;
			bottone.hidden = true;
			g_EconomiaOltre.push(nome);
			continue;
		}
		++k;
		const x = (n % 5) * 38, y = Math.floor(n / 5) * 38;
		bottone.size = { "left": x, "top": y, "right": x + 36, "bottom": y + 36 };
		// Niente scritte sopra l'icona (il testo sta nel suggerimento); grigia se non utilizzabile.
		bottone.caption = "";
		Engine.GetGUIObjectByName(nome + "_icona").sprite = "stretched:" + (bottone.enabled ? "" : "grayscale:") +
			"session/icons/" + (g_EconomiaIconeDinamiche[nome] || "economia/" + ECONOMIA_COMANDI_ICONE[nome] + ".png");
		++n;
	}
	Engine.GetGUIObjectByName("economiaFuocoBottone_scelto").hidden = !g_EconomiaFuocoPronto;
	Engine.GetGUIObjectByName("economiaBomba_scelto").hidden = !g_EconomiaBombaPronta;
	Engine.GetGUIObjectByName("economiaSchiera_scelto").hidden = !g_EconomiaSchieraAccesa;
}

/** I bottoni di spada, lancia, scudo e arco, per una o piu' unita' (clic sinistro sale di livello, destro scende). */
function economiaBottoneSpada(stati)
{
	economiaBottoneEquip(stati, "spada", "economiaSpada");
	economiaBottoneEquip(stati, "lancia", "economiaLancia");
	economiaBottoneEquip(stati, "scudo", "economiaScudo");
	economiaBottoneEquip(stati, "arco", "economiaArco");
}

function economiaBottoneEquip(stati, tipo, nomeBottone)
{
	const bottone = Engine.GetGUIObjectByName(nomeBottone);
	const dati = stati.filter(s => s.player === Engine.GetPlayerID() && s.economia && s.economia.equip && s.economia.equip[tipo].puo).map(s => s.economia.equip[tipo]);
	bottone.hidden = !dati.length;
	if (bottone.hidden)
		return;
	const nome = { "spada": "Sword", "lancia": "Spear", "scudo": "Shield", "arco": "Bow" }[tipo];
	const stato = Engine.GuiInterfaceCall("EconomiaMerci");
	const tabella = stato && stato.merci[tipo] ? stato.merci[tipo].livelli : [];
	const nomi = {};
	for (const d of dati)
		nomi[d.livello ? d.nome + (d.sospeso ? " (suspended)" : "") : "none"] = (nomi[d.livello ? d.nome + (d.sospeso ? " (suspended)" : "") : "none"] || 0) + 1;
	const unico = dati.length === 1 ? dati[0] : null;
	bottone.enabled = true;
	bottone.tooltip = nome + ": left click = goes up one level, right click = goes down one (the removed piece is lost).\n" +
		"The piece is taken from the storage of the city where the unit is (forges make them); the gift costs no denarii.\n" +
		"Applies to all selected units that can use it. Upkeep is paid every day (treasury, or purse if the unit bought it itself); " +
		"if the money is missing the bonus is suspended and after 5 days the piece is lost.\n" +
		tabella.map((l, i) => (i + 1) + ". " + l.nome + ": upkeep " + l.manutenzione + " per day, " + l.pezzi + " in storage").join("\n") + "\n" +
		(unico ? "Now: " + (unico.livello ? unico.nome + (unico.sospeso ? " (suspended for " + unico.sospeso + " days)" : "") + ", upkeep " + unico.manutenzione + " per day" : "none") +
			(unico.prossima ? ". Next level: " + unico.prossima.nome + "." : ". Maximum level.") :
			"Chosen: " + Object.keys(nomi).map(n => nomi[n] + " " + n).join(", ") + ".");
}

/**
 * I bottoni per piu' unita' scelte: ogni comando compare se ha senso per almeno una di loro
 * (gli ordini si danno a tutta la selezione e il gestore salta chi non puo').
 */
function economiaBottoniMultipli(stati)
{
	for (const nome of ECONOMIA_COMANDI)
		Engine.GetGUIObjectByName(nome).hidden = true;
	const mio = Engine.GetPlayerID();
	const fuoco = Engine.GetGUIObjectByName("economiaFuocoBottone");
	fuoco.hidden = !stati.some(s => s.player === mio && s.unitAI && !economiaInPace(s));
	fuoco.tooltip = "Set fire (Alt+H): then click on the ground. The selected units walk there and light it. Fire damages everything, burns people too and never goes out.";
	economiaBottoneSpada(stati);
	economiaBottoneAlbero(stati);
	economiaBottoneIncanta(stati);
	economiaBottoneDrago(stati);
	economiaBottoneBomba(stati);
	economiaBottoneRotta(stati);
	economiaBottonePilota(stati);
	economiaBottoneSchiera(stati);
	economiaBottoneRecluta(stati);
	const dati = stati.filter(s => s.player === mio && s.economia).map(s => s.economia);
	if (!dati.length)
		return;
	const mostra = (nome, visibile, tooltip, abilitato) =>
	{
		const b = Engine.GetGUIObjectByName(nome);
		b.hidden = !visibile;
		if (visibile)
		{
			b.tooltip = tooltip + "\n(Applies to the selected units for which it is possible.)";
			b.enabled = abilitato !== false;
		}
	};
	const vivi = dati.filter(d => !d.schiavo);
	mostra("economiaPrelevaBottone", dati.some(d => d.borsa && !d.re), "Withdraw from each purse " + dati[0].passaggio + " denarii: they go to the treasury and cost happiness.");
	mostra("economiaPrelevaTutto", dati.some(d => d.borsa && !d.re), "Withdraw each entire purse: it goes to the treasury and costs happiness.");
	mostra("economiaDono", dati.some(d => d.umore !== null && !d.schiavo && !d.re), "Gift of " + dati[0].dono + " denarii each, from the treasury to the purse. Happiness +10 (once a day). Alt+N.");
	for (const [tipo, , spiegazione] of ECONOMIA_BOTTONI)
	{
		const prezzo = dati[0].prezziQuote[tipo];
		mostra("economiaInvesti_" + tipo, vivi.length > 0, "Each one invests " + prezzo + " denarii from their purse: " + spiegazione, vivi.some(d => d.borsa >= prezzo));
	}
	mostra("economiaMestiere_mercante", dati.some(d => d.puoMercante), "Authorise: whoever can becomes a merchant.");
	mostra("economiaMestiere_notabile", dati.some(d => d.puoNotabile), "Authorise: whoever can becomes a notable.");
	mostra("economiaMestiere_torna", dati.some(d => d.carriera), "Anyone with a career goes back to their previous trade (nobles lose their title).");
	mostra("economiaTitolo", dati.some(d => d.aspiraTitolo), "Buys the noble title for those who can afford it.", dati.some(d => d.puoTitolo));
	mostra("economiaSchiavo", dati.some(d => d.nobile), "Each selected noble buys a slave (from their purse).", dati.some(d => d.puoSchiavo));
	const daGiurare = dati.some(d => !d.legame && d.puoLegame);
	g_EconomiaAzioneSuddito = daGiurare ? "giura" : "lascia";
	mostra("economiaSuddito", dati.some(d => d.legame || d.puoLegame), daGiurare ?
		"Whoever can swears loyalty to the nearest noble (guards or subjects). Alt+J." : "Anyone bound to a noble breaks the bond. Alt+J.");
	const capi = dati.filter(d => d.nobile && d.sudditi);
	const richiamabili = capi.reduce((n, d) => n + d.sudditi.guardie + d.sudditi.liberi + d.sudditi.schiavi, 0);
	mostra("economiaNobile_centro", dati.some(d => d.nobile && d.centriOrfani > 0), "Adopts the Civic Center left without a noble (the nearest): the noble becomes its lord and the centre is their fief. Centres without a noble: " + Math.max(0, ...dati.map(d => d.centriOrfani || 0)) + ".");
	mostra("economiaNobile_richiama", capi.length > 0, "All the men of the selected nobles (" + richiamabili + ") return to them.", richiamabili > 0);
	mostra("economiaNobile_soldati", capi.length > 0, "Selects the guards of the selected nobles.", capi.some(d => d.sudditi.guardie));
	mostra("economiaNobile_schiavi", capi.length > 0, "Selects the slaves of the selected nobles.", capi.some(d => d.sudditi.schiavi));
	const daLavorare = dati.some(d => !d.artigiano && d.puoArtigiano);
	g_EconomiaAzioneArtigiano = daLavorare ? "lavora" : "smetti";
	mostra("economiaArtigiano", dati.some(d => d.artigiano || d.puoArtigiano), ECONOMIA_SPIEGA_ARTIGIANO);
	mostra("economiaNomina", dati.some(d => d.aspiraTitolo && d.reVivo && !d.re), "The King makes nobles of the selected notables, at no price.");
	mostra("economiaRe_convoca", dati.some(d => d.re), "Summon: all other nobles come to the King.");
	mostra("economiaRe_tributo", dati.some(d => d.re), "Tribute: each noble pays a quarter of their purse into the treasury.", dati.some(d => d.re && !d.reTributo));
}

var economia_comandi_displaySingle = displaySingle;
displaySingle = function(entState)
{
	economiaAzzeraComandi();
	economia_comandi_displaySingle(entState);
	economiaBottoneSpada([entState]);
	economiaBottoneAlbero([entState]);
	economiaBottoneIncanta([entState]);
	economiaBottoneDrago([entState]);
	economiaBottoneBomba([entState]);
	economiaBottoneAmbasciatore(entState);
	economiaBottoneRotta([entState]);
	economiaBottonePilota([entState]);
	economiaBottoneSchiera([entState]);
	economiaBottoneRecluta([entState]);
	economiaBottoneAdotta(entState);
	economiaBottoneBottega(entState);
	economiaDisponiComandi();
};

/**
 * Si riparte da zero a ogni selezione: senza questo un bottone nascosto perche' stava in un'altra pagina
 * veniva rimostrato anche con un'unita' diversa, a cui non c'entrava niente.
 */
function economiaAzzeraComandi()
{
	for (const nome of ECONOMIA_COMANDI)
		Engine.GetGUIObjectByName(nome).hidden = true;
	g_EconomiaOltre = [];
}

// Con piu' unita' scelte compare ogni comando che ha senso per almeno una di loro.
var economia_comandi_displayMultiple = displayMultiple;
displayMultiple = function(entStates)
{
	economia_comandi_displayMultiple(entStates);
	economiaBottoniMultipli(entStates);
	economiaDisponiComandi();
};

// Le formazioni compaiono dopo i dettagli: si ridispone quando cambia il loro numero.
var g_EconomiaFormazioniViste = -1;
var economia_comandi_onTick = onTick;
onTick = function()
{
	economia_comandi_onTick();
	let formazioni = 0;
	for (let i = 0; i < 15; ++i)
		if (!Engine.GetGUIObjectByName("unitFormationButton[" + i + "]").hidden)
			++formazioni;
	if (formazioni !== g_EconomiaFormazioniViste)
	{
		g_EconomiaFormazioniViste = formazioni;
		economiaDisponiComandi();
	}
};

// Rotella del mouse sul pannello di sinistra = cambio pagina.
var g_EconomiaRotellaPronta = false;
var economia_comandi_onTick2 = onTick;
onTick = function()
{
	economia_comandi_onTick2();
	if (g_EconomiaRotellaPronta)
		return;
	const pannello = Engine.GetGUIObjectByName("supplementalSelectionDetails");
	if (!pannello)
		return;
	pannello.onMouseWheelUp = () => { if (g_EconomiaPagina > 0 && !Engine.GetGUIObjectByName("economiaPagina").hidden) economiaCambiaPagina(-1); };
	pannello.onMouseWheelDown = () => { if (!Engine.GetGUIObjectByName("economiaPagina").hidden) economiaCambiaPagina(1); };
	g_EconomiaRotellaPronta = true;
};

/** Il pilota automatico, sul centro civico: acceso/spento e, se acceso, i due limiti. */
function economiaBottonePilota(stati)
{
	const centri = stati.filter(s => s.economiaPilota).map(s => s.economiaPilota);
	const accesi = centri.filter(c => c.acceso);
	const tutti = centri.length > 0 && accesi.length == centri.length;
	const bottone = Engine.GetGUIObjectByName("economiaPilota");
	bottone.hidden = !centri.length;
	Engine.GetGUIObjectByName("economiaPilota_scelto").hidden = !tutti;
	if (centri.length)
	{
		const senza = centri.some(c => !c.nobile);
		bottone.enabled = true;
		bottone.tooltip = (tutti ?
			"Autopilot ON: the city runs itself (trains people here, opens shops, builds houses, fields, storehouses, a market, a forge, a temple and towers, researches the town and city phases, trains merchants when you have two markets, and moves gatherers where something is missing). It changes what the workshops make and, when the treasury is full, buys the missing materials. Workshops you set by hand stay as you want them: to give them back to the autopilot, turn it off and on again. Click: turn it off." :
			"Turn on the autopilot: the city runs itself, within the worker and warrior limits you choose. You can turn it off whenever you like.") +
			"\n" + (senza ? "WARNING: there is no noble in the city. The autopilot goes on, but three times slower and without researching upgrades: bring a noble or the King here." : "Guided by: " + centri[0].nobile + ".") +
			economiaPilotaMotivi(accesi, senza);
	}
	for (const [chi, nome, chiave] of [["Lav", "lavoratori", "lav"], ["Guer", "guerrieri", "guer"]])
	{
		const limite = Engine.GetGUIObjectByName("economiaPilota" + chi);
		limite.hidden = !accesi.length;
		if (!accesi.length)
			continue;
		limite.enabled = true;
		limite.tooltip = "Limit of " + nome + ": " + accesi.map(c => c[chiave]).join(", ") +
			".\nLeft click +" + accesi[0].passo + ", right click -" + accesi[0].passo + ".";
		Engine.GetGUIObjectByName("economiaPilota" + chi + "_testo").caption = String(accesi[0][chiave]);
	}
	economiaBottoneStrategia(accesi);
	economiaBottoneArmate(centri.length > 0);
}

/** Cosa aspetta il pilota: le righe in fondo alla spiegazione del bottone, e un punto esclamativo sull'icona quando e' in attesa. */
function economiaPilotaMotivi(accesi, senza)
{
	const motivi = [], note = [];
	for (const c of accesi)
	{
		for (const m of c.motivi || [])
			if (motivi.indexOf(m) === -1)
				motivi.push(m);
		for (const n of c.note || [])
			if (note.indexOf(n) === -1)
				note.push(n);
	}
	Engine.GetGUIObjectByName("economiaPilota_attesa").hidden = !accesi.length || !motivi.length && !senza;
	if (!accesi.length)
		return "";
	return "\n" + (motivi.length ? "Waiting for: " + motivi.slice(0, 5).join("; ") + "." : "All going well: nothing is blocking it.") +
		(note.length ? "\nDa sapere: " + note.join("; ") + "." : "");
}

/** "Armate" e "Richiama" sul centro civico: i soldati della citta' marciano in un punto della mappa o tornano a casa. */
function economiaBottoneArmate(ci_sono)
{
	const marcia = Engine.GetGUIObjectByName("economiaArmate");
	const richiama = Engine.GetGUIObjectByName("economiaArmateRichiama");
	marcia.hidden = !ci_sono;
	richiama.hidden = !ci_sono;
	if (!ci_sono)
	{
		g_EconomiaArmatePronto = false;
		return;
	}
	marcia.enabled = true;
	richiama.enabled = true;
	marcia.tooltip = "Armies: then click a point on the map. All the soldiers of this city (infantry, cavalry and champions) march there and attack whoever they meet. " +
		"Nobles, workers and traders stay at home. Esc or right click cancels.";
	richiama.tooltip = "Recall: the city's soldiers return to the civic centre.";
	Engine.GetGUIObjectByName("economiaArmate_scelto").hidden = !g_EconomiaArmatePronto;
}

/** La strategia del pilota: il bottone dei preset e le quattro priorita' (militare, commercio, materie prime, cibo). */
const ECONOMIA_PILOTA_PESI = [
	["Mil", "mil", "Military", "from 3: a barracks and the best soldiers you can afford, keeping a reserve; from 3 also forge upgrades"],
	["Com", "com", "Trade", "shops, artisans and market"],
	["Mat", "mat", "Raw materials", "wood, stone and metal"],
	["Cib", "cib", "Food", "gathering and fields"]
];
function economiaBottoneStrategia(accesi)
{
	const preset = Engine.GetGUIObjectByName("economiaPilotaPreset");
	preset.hidden = !accesi.length;
	for (const [chi] of ECONOMIA_PILOTA_PESI)
		Engine.GetGUIObjectByName("economiaPilota" + chi).hidden = !accesi.length;
	if (!accesi.length)
		return;
	const c = accesi[0];
	preset.enabled = true;
	Engine.GetGUIObjectByName("economiaPilotaPreset_testo").caption = c.presetCorto;
	preset.tooltip = "Strategy: " + c.preset + (c.preset === "Auto" ? " (the city raises the priorities by itself where stocks or soldiers are lacking)." : ".") +
		"\nClick: change strategy (Balanced, War, Market, Resources, Auto)." +
		"\nWith the four buttons next to it you set the priorities from 0 to 5 yourself: left click +1, right click -1.";
	for (const [chi, chiave, nome, spiega] of ECONOMIA_PILOTA_PESI)
	{
		const b = Engine.GetGUIObjectByName("economiaPilota" + chi);
		b.enabled = true;
		b.tooltip = "Priority " + nome + ": " + accesi.map(x => x[chiave]).join(", ") + " out of 5 (" + spiega + ").\nLeft click +1, right click -1.";
		Engine.GetGUIObjectByName("economiaPilota" + chi + "_testo").caption = String(c[chiave]);
	}
}

/** "Adotta il centro senza nobile": anche con un solo nobile scelto. */
function economiaBottoneAdotta(stato)
{
	const d = stato.player === Engine.GetPlayerID() && stato.economia;
	const bottone = Engine.GetGUIObjectByName("economiaNobile_centro");
	bottone.hidden = !(d && d.nobile && d.centriOrfani > 0);
	if (bottone.hidden)
		return;
	bottone.enabled = true;
	bottone.tooltip = "Adopts the Civic Center left without a noble (the nearest): the noble becomes its lord and the centre is their fief. Centres without a noble: " + d.centriOrfani + ".";
}

/** Il bottone "Pianta albero": per i lavoratori civili scelti (una o piu' unita'). */
function economiaBottoneAlbero(stati)
{
	const bottone = Engine.GetGUIObjectByName("economiaAlberoBottone");
	bottone.hidden = !stati.some(s => s.player === Engine.GetPlayerID() && s.economia && s.economia.puoPiantare);
	bottone.tooltip = "Plant tree: then click on the ground. The selected workers go there, work for 8 seconds and pay 10 denarii from the treasury. " +
		"The sapling grows in 5 minutes and becomes an oak to chop. Esc or right click cancels.";
}

/** Il bottone "Incanta": per i preti scelti. Poi si clicca su un animale selvatico. */
function economiaBottoneIncanta(stati)
{
	const bottone = Engine.GetGUIObjectByName("economiaIncantaBottone");
	bottone.hidden = !stati.some(s => s.player === Engine.GetPlayerID() && s.identity && s.identity.classes.includes("Healer"));
	bottone.tooltip = "Enchant: then click on a wild animal (a bird too). The priest goes there, pays 50 denarii from the treasury and the animal becomes yours: " +
		"it follows the priest, guards and fights (birds dive-bomb). Each priest controls 4, then rests 20 seconds. If the priest dies the spell fades. Esc cancels.";
}

/** Il bottone "Drago": per i preti scelti, un clic e il drago nasce accanto al prete. */
function economiaBottoneDrago(stati)
{
	const bottone = Engine.GetGUIObjectByName("economiaDragoBottone");
	bottone.hidden = !stati.some(s => s.player === Engine.GetPlayerID() && s.identity && s.identity.classes.includes("Healer"));
	const dragoMio = stati.some(s => s.player === Engine.GetPlayerID() && s.identity && (s.identity.classes.includes("Healer") || s.identity.classes.includes("Dragon")));
	Engine.GetGUIObjectByName("economiaDragoVola").hidden = !dragoMio;
	Engine.GetGUIObjectByName("economiaDragoVola").tooltip = "Fly: the dragon (or the dragons of the selected priests) flies at 10 metres and flaps its wings.";
	Engine.GetGUIObjectByName("economiaDragoCammina").hidden = !dragoMio;
	Engine.GetGUIObjectByName("economiaDragoCammina").tooltip = "Walk: the dragon (or the dragons of the selected priests) lands and walks.";
	bottone.tooltip = "HUNTER dragon (800 health): costs 400 denarii from the treasury. Fast, bite 70 and fire: strong against units, weak against walls. " +
		"Lives until it dies; then the priest can create another by paying. One dragon per priest.\n" +
		"Right click: creates the DESTROYER dragon instead (game model, 800 health): slow, weak against units but tears down walls and buildings (6 times the damage).";
}

/** Le botteghe: il bottone Bottega apre il menu dei prodotti (un bottone per ognuno); poi un bottone per ogni livello con la sua percentuale. */
function economiaBottoneBottega(stato)
{
	const bottone = Engine.GetGUIObjectByName("economiaBottega");
	const off = stato && stato.player === Engine.GetPlayerID() && stato.economiaOfficina;
	bottone.hidden = !off;
	for (let i = 1; i <= 4; ++i)
		Engine.GetGUIObjectByName("economiaMix" + i).hidden = true;
	for (let i = 1; i <= 5; ++i)
		Engine.GetGUIObjectByName("economiaProd" + i).hidden = true;
	Engine.GetGUIObjectByName("economiaProdChiudi").hidden = true;
	if (!off)
	{
		g_EconomiaMenuBottega = 0;
		return;
	}
	if (g_EconomiaMenuBottega && g_EconomiaMenuBottega !== stato.id)
		g_EconomiaMenuBottega = 0;
	const menu = g_EconomiaMenuBottega === stato.id;
	bottone.enabled = true;
	g_EconomiaIconeDinamiche.economiaBottega = off.apribile ? "economia/bottega.png" : "merci/" + off.icona + ".png";
	bottone.tooltip = (off.apribile ?
		"Shop: choose what to make there. " + (off.apribile === "House" ? "The house becomes a shop (green colour)." : "The market becomes a shop (blue colour).") :
		"Shop - now produces: " + off.nomeGruppo + ".") +
		"\nClick: " + (menu ? "closes" : "opens") + " the product menu; you choose, nothing is automatic.\n" +
		(off.apribile ? "Then the people you choose as artisans go to the nearest open shop (up to 3 per shop)." :
			"Artisans " + off.artigiani + " of " + off.massimo + ", working " + off.alLavoro + ". Alt+O: goods storage.");
	g_EconomiaScelteBottega = [];
	if (menu)
	{
		off.scelte.slice(0, 5).forEach((c, i) =>
		{
			const b = Engine.GetGUIObjectByName("economiaProd" + (i + 1));
			b.hidden = false;
			b.enabled = true;
			g_EconomiaScelteBottega.push(c.gruppo);
			g_EconomiaIconeDinamiche["economiaProd" + (i + 1)] = "merci/" + c.icona + ".png";
			Engine.GetGUIObjectByName("economiaProd" + (i + 1) + "_scelto").hidden = c.gruppo !== off.gruppo;
			b.tooltip = (c.gruppo === off.gruppo ? "Now: " : "Produce: ") + c.nome + ".\n" +
				(off.apribile ? "Opens the shop with this product." : "Changes this shop's production.");
		});
		const chiudi = Engine.GetGUIObjectByName("economiaProdChiudi");
		chiudi.hidden = !off.chiudibile || !!off.apribile;
		chiudi.enabled = true;
		chiudi.tooltip = "Closes the shop: the building goes back to normal and the artisans notice by themselves.";
	}
	if (off.apribile || !off.livelli)
		return;
	off.livelli.forEach((l, i) =>
	{
		const m = Engine.GetGUIObjectByName("economiaMix" + (i + 1));
		m.hidden = false;
		m.enabled = true;
		g_EconomiaIconeDinamiche["economiaMix" + (i + 1)] = "merci/" + off.icona + ".png";
		Engine.GetGUIObjectByName("economiaMix" + (i + 1) + "_testo").caption = l.percento + "%";
		m.tooltip = "Level " + (i + 1) + " - " + (/^(of|with) /.test(l.nome) ? off.nomeGruppo + " " + l.nome : l.nome + " " + off.nomeGruppo) + ": " + l.percento + "% of pieces (weight " + l.peso + " out of 10).\n" +
			"Left click = more pieces of this level, right click = fewer. Percentages are computed among the weights of all levels; " +
			"if the raw materials of a level run out the shop makes another level.\n" +
			"Recipe: " + economiaRicetta(l.ricetta) + " (" + l.secondi + " seconds of work).";
	});
}

function economiaCambiaPercentuale(livello, delta)
{
	const edificio = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && edificio.length)
		Engine.PostNetworkCommand({ "type": "economia-mix", "livello": livello, "delta": delta, "entities": edificio });
}

/** I bottoni della bomba nascosta: "Bomba" (poi si clicca il punto) per le unita' a piedi o a cavallo, "Esplodi" per tutte le bombe. */
function economiaBottoneBomba(stati)
{
	const mio = Engine.GetPlayerID();
	const bomba = Engine.GetGUIObjectByName("economiaBomba");
	const esplodi = Engine.GetGUIObjectByName("economiaEsplodi");
	const posso = mio > 0 && stati.some(s => s.player === mio && s.unitAI && !economiaInPace(s) && !s.identity?.classes?.includes("Dragon") && !s.identity?.classes?.includes("DragonGioco"));
	bomba.hidden = !posso;
	esplodi.hidden = !posso;
	bomba.tooltip = "Hidden bomb: costs 150 denarii from the treasury. Then click the spot: the nearest selected unit goes there and places it. " +
		"Only you can see it. It explodes if an enemy approaches (3 metres) or with the Detonate button: it kills ALL units within 12 metres, yours too, and damages buildings (400). Maximum 10 bombs.";
	esplodi.tooltip = "Detonate: immediately blows up all your placed bombs. All units within their radius (12 metres) die, yours too.";
}

/** Il bottone "Rotta automatica" dei mercanti (una o piu' unita'). */
var g_EconomiaRottaAutomatica = true;
function economiaBottoneRotta(stati)
{
	const bottone = Engine.GetGUIObjectByName("economiaRotta");
	const mercanti = stati.filter(s => s.player === Engine.GetPlayerID() && s.economiaRotta);
	bottone.hidden = !mercanti.length;
	Engine.GetGUIObjectByName("economiaRotta_scelto").hidden = true;
	if (bottone.hidden)
		return;
	const automatici = mercanti.filter(s => s.economiaRotta.auto).length;
	const tutti = automatici == mercanti.length;
	g_EconomiaRottaAutomatica = !tutti;
	bottone.enabled = true;
	Engine.GetGUIObjectByName("economiaRotta_scelto").hidden = !tutti;
	bottone.tooltip = (tutti ? "Automatic route ON: the merchant picks by itself the two markets (yours or allied) that pay best, and may change them at the end of a trip. Click: turn it off." :
		"Turn on the automatic route: the merchant picks by itself the markets that pay best.") +
		"\nIf you click on a market yourself, you are in charge." + (mercanti.length > 1 ? "\nAutomatic: " + automatici + " of " + mercanti.length + "." : "");
}

function economiaRottaCambia()
{
	Engine.PostNetworkCommand({ "type": "economia-rotta", "entities": g_Selection.toList(), "automatico": g_EconomiaRottaAutomatica });
}

var g_EconomiaSchieraAccesa = false;

/** L'interruttore della scorta in formazione, per uno o piu' nobili scelti. */
function economiaBottoneSchiera(stati)
{
	const bottone = Engine.GetGUIObjectByName("economiaSchiera");
	const capi = stati.filter(s => s.player === Engine.GetPlayerID() && s.economia && s.economia.nobile && s.economia.sudditi).map(s => s.economia.sudditi);
	bottone.hidden = !capi.length;
	g_EconomiaSchieraAccesa = capi.length > 0 && capi.every(s => s.schiera);
	if (bottone.hidden)
		return;
	const uomini = capi.reduce((n, s) => n + s.scorta, 0);
	bottone.enabled = true;
	bottone.tooltip = "Escort in formation: " + (g_EconomiaSchieraAccesa ? "ON. Click to leave it free." : "off. Click to line it up.") +
		"\nInfantry in front and at the sides, ranged units behind, cavalry on the wings. If an enemy arrives they fight, then return to their place." +
		"\nEscort men now: " + uomini + ".";
}

function economiaCambiaSchiera()
{
	Engine.PostNetworkCommand({ "type": "economia-schiera", "entities": g_Selection.toList(), "accesa": !g_EconomiaSchieraAccesa });
}

function economiaBottoneRecluta(stati)
{
	const bottone = Engine.GetGUIObjectByName("economiaReclutaBottone");
	bottone.hidden = !stati.some(s => s.player === Engine.GetPlayerID() && s.economiaRecluta);
	bottone.enabled = true;
	bottone.tooltip = "Recruit men: workers and soldiers paid in denarii, they arrive at once.";
}

/** Un ambasciatore che non ha tradito: niente fuoco e niente bombe. */
function economiaInPace(stato)
{
	return !!stato.economiaAmbasciatore && !stato.economiaAmbasciatore.traditore;
}

/** "Tratta" e "Tradisci" per il proprio ambasciatore, "Espelli" per quello di un nemico nella propria terra. */
function economiaBottoneAmbasciatore(stato)
{
	const dati = stato.economiaAmbasciatore;
	const io = Engine.GetPlayerID();
	const mostra = (nome, visibile, tooltip, abilitato) =>
	{
		const bottone = Engine.GetGUIObjectByName(nome);
		bottone.hidden = !visibile;
		bottone.enabled = abilitato;
		bottone.tooltip = tooltip;
	};
	const mio = !!dati && io > 0 && stato.player === io && !dati.traditore;
	mostra("economiaAmbTratta", mio, "Negotiate: offer denarii to the enemy or ask for them. He must be near their civic centre (60 metres).", true);
	mostra("economiaAmbTradisci", mio, "Betray: he loses his neutrality AT ONCE and forever. He can attack and anyone can kill him. " +
		"Your nobles lose 10 happiness and for 10 minutes nobody receives your ambassadors.", true);
	mostra("economiaAmbEspelli", !!dati && io > 0 && dati.neutrale && dati.ospite === io,
		"Expel: he has 30 seconds to leave your land, then you can attack him. For 5 minutes you will not receive that player's ambassadors.", !!dati && !dati.espulso);
	if (mio || dati && dati.neutrale && dati.ospite === io)
		Engine.GetGUIObjectByName("economiaFuocoBottone").hidden = true;
}
