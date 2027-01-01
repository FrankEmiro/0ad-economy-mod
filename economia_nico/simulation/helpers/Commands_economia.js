// Mod economia: il giocatore sceglie la tassa. Il valore viene controllato dal gestore.
g_Commands["economia-tassa"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaImpostaTassa(player, cmd.gruppo, cmd.aliquota);
};

g_Commands["economia-vendita"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaImpostaVendita(player, !!cmd.attiva);
};

// Vendita automatica delle merci: accesa o spenta, ordine di vendita, pezzi da tenere.
g_Commands["economia-vendita-merci"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineVenditaMerci(player, cmd.azione, "" + cmd.gruppo, cmd.valore);
};

// Il giocatore ordina alle unita' scelte di comprare una quota di campo, magazzino o mercato.
g_Commands["economia-investi"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaInvesti(player, data.entities || [], cmd.tipo);
};

// Il giocatore autorizza un cambio di mestiere (o lo annulla).
g_Commands["economia-mestiere"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaCambiaMestiere(player, data.entities || [], cmd.ruolo);
};

// Il municipio recluta uomini pagati in denari.
g_Commands["economia-recluta"] = function(player, cmd, data)
{
	for (const edificio of (data.entities || []).slice(0, 1))
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaRecluta(player, edificio, cmd.tipo, cmd.quanti, cmd.nobile, cmd.modello);
};

g_Commands["economia-arruola"] = function(player, cmd, data)
{
	for (const edificio of (data.entities || []).slice(0, 1))
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaArruola(player, edificio, cmd.tipo);
};

// Il bersaglio e' un'unita' altrui: il controllo che si possa corrompere lo fa il gestore.
g_Commands["economia-corrompi"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaCorrompi(player, cmd.target);
};

g_Commands["economia-dona"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaDona(player, data.entities || []);
};

// Pilota automatico del centro civico: azione "on", "off", "lav" o "guer" (con delta).
// Armate: i soldati della citta' (centro civico scelto) marciano a un punto ("marcia") o tornano al centro ("richiama").
g_Commands["economia-armate"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineArmate(player, data.entities || cmd.entities || [], cmd.azione, +cmd.x, +cmd.z);
};

g_Commands["economia-pilota"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdinePilota(player, data.entities || cmd.entities || [], cmd.azione, cmd.delta);
};

// Lavoro automatico dei civili fermi: acceso true o false.
g_Commands["economia-lavoro-auto"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaLavoroAutoCambia(player, !!cmd.acceso);
};

// Politica: dare una carica a un nobile (nobile 0 = lasciarla vuota).
g_Commands["economia-carica"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaNominaCarica(player, cmd.carica, cmd.nobile);
};

// Politica: approvare o togliere una legge.
g_Commands["economia-legge"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaCambiaLegge(player, cmd.legge, !!cmd.attiva);
};

g_Commands["economia-titolo"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaCompraTitolo(player, data.entities || []);
};

g_Commands["economia-adotta-centro"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAdottaCentro(player, data.entities || []);
};

g_Commands["economia-richiama"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaRichiama(player, data.entities || []);
};

// La scorta del nobile in formazione (accesa true) o libera.
g_Commands["economia-schiera"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineSchiera(player, data.entities || [], !!cmd.accesa);
};

g_Commands["economia-suddito"] = function(player, cmd, data)
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	if (cmd.azione === "schiavo")
		for (const ent of data.entities || [])
			cmpBarter.EconomiaCompraSchiavo(player, ent);
	else if (cmd.azione === "lascia")
		cmpBarter.EconomiaLascia(player, data.entities || []);
	else
		cmpBarter.EconomiaSottometti(player, data.entities || []);
};

// Officine e merci: artigiani, prodotto della fucina, vendite.
g_Commands["economia-artigiano"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineArtigiano(player, data.entities || [], cmd.azione);
};

g_Commands["economia-produce"] = function(player, cmd, data)
{
	for (const ent of (data.entities || []).slice(0, 1))
		if (cmd.gruppo)
			Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaImpostaProdotto(player, ent, cmd.gruppo);
		else
			Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaCambiaProdotto(player, ent);
};

// Percentuale di un livello nella produzione di una bottega (+1 o -1 al peso).
g_Commands["economia-mix"] = function(player, cmd, data)
{
	for (const ent of (data.entities || []).slice(0, 1))
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaCambiaPeso(player, ent, cmd.livello, cmd.delta);
};

g_Commands["economia-merci"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineMerci(player, cmd.azione, cmd.merce, cmd.quanti);
};

// Anche l'ordine di costruzione viene controllato, non solo l'elenco dei bottoni.
// Centri cittadini, fortezze e ville li costruisce solo un nobile; sono suo possedimento
// (i centri solo se ne esiste gia' uno: il primo resta sempre tuo).
const economia_construct = g_Commands.construct;
g_Commands.construct = function(player, cmd, data)
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	const centro = cmpBarter.EconomiaEModelloCentro(cmd.template);
	const fortezza = cmpBarter.EconomiaEModelloFortezza(cmd.template);
	const villa = cmpBarter.EconomiaEModelloVilla(cmd.template);
	if (!centro && !fortezza && !villa)
		return economia_construct.call(this, player, cmd, data);
	if (centro && !cmpBarter.EconomiaPuoFondare(player, data.entities || []))
		return cmpBarter.EconomiaAvviso(player, "Only a noble can found a new city centre.");
	// Con centri = 1 la domanda e' solo "c'e' un nobile?".
	if ((fortezza || villa) && !cmpBarter.EconomiaPuoFondare(player, data.entities || [], 1))
		return cmpBarter.EconomiaAvviso(player, "Only a noble can build " + (villa ? "a villa." : "a fortress."));
	const nobile = (data.entities || []).find(ent => cmpBarter.EconomiaSignore(player, ent));
	if (villa && nobile && cmpBarter.EconomiaPossedimentiDi(nobile, "villa") >= 1)
		return cmpBarter.EconomiaAvviso(player, cmpBarter.economiaUnita.get(nobile).nome + " already has a villa.");
	if (!nobile)
		return economia_construct.call(this, player, cmd, data);
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const prima = cmpRangeManager.GetEntitiesByPlayer(player);
	const centri = cmpBarter.EconomiaContaCentri(prima);
	const risultato = economia_construct.call(this, player, cmd, data);
	if (!centro || centri)
		for (const ent of cmpRangeManager.GetEntitiesByPlayer(player))
			// Se il posto non va bene il gioco lascia per un istante un cantiere fuori dalla mappa.
			if (prima.indexOf(ent) === -1 && Engine.QueryInterface(ent, IID_Foundation) &&
				Engine.QueryInterface(ent, IID_Position)?.IsInWorld() &&
				Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).GetCurrentTemplateName(ent).endsWith(cmd.template))
			{
				cmpBarter.EconomiaAssegnaFeudo(ent, nobile);
				cmpBarter.EconomiaAvviso(player, (centro ? "The new centre is the fief of " : villa ? "The villa is the estate of " :
					"The fortress is the estate of ") + cmpBarter.economiaUnita.get(nobile).nome + ".");
			}
	return risultato;
};

// Il Re: nominare nobili, convocare i nobili, chiedere il tributo.
g_Commands["economia-nomina"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaNomina(player, data.entities || []);
};

g_Commands["economia-re"] = function(player, cmd, data)
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	if (cmd.azione === "convoca")
		cmpBarter.EconomiaConvoca(player, data.entities || []);
	else if (cmd.azione === "tributo")
		cmpBarter.EconomiaTributo(player, data.entities || []);
};

// Ordini dalla scheda del singolo uomo: paga, razione, denari dati o tolti.
g_Commands["economia-persona"] = function(player, cmd, data)
{
	for (const ent of data.entities || [])
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdinePersonale(player, ent, cmd.ordine, cmd.valore);
};

// Le unita' scelte vanno al punto indicato e appiccano il fuoco (solo le unita' possono farlo).
g_Commands["economia-appicca"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineFuoco(player, data.entities || [], +cmd.x, +cmd.z);
};

// Spada, lancia, scudo o arco: +1 sale di livello, -1 scende. Vale per tutte le unita' scelte.
g_Commands["economia-spada"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineSpada(player, data.entities || [], cmd.verso > 0 ? 1 : -1,
		["spada", "lancia", "scudo", "arco"].indexOf(cmd.tipo) !== -1 ? cmd.tipo : "spada");
};

// Piantare un albero: i lavoratori scelti vanno al punto e piantano.
g_Commands["economia-pianta"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdinePianta(player, data.entities || [], +cmd.x, +cmd.z, !!cmd.coda);
};

// Incantesimo: il prete scelto va dall'animale selvatico e lo incanta.
g_Commands["economia-incanta"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineIncanta(player, data.entities || cmd.entities || [], +cmd.target);
};

// Drago: il prete scelto lo crea (400 denari dalla cassa), uno per prete.
g_Commands["economia-drago"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineDrago(player, data.entities || cmd.entities || [], !!cmd.modelloGioco);
};

// Drago: bottoni Vola / Cammina.
g_Commands["economia-drago-modo"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineDragoModo(player, data.entities || cmd.entities || [], !!cmd.vola);
};

// Compravendita manuale in una citta' con un tuo mercato.
g_Commands["economia-scambio"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaScambioManuale(player, +cmd.citta, cmd.azione, "" + cmd.articolo, +cmd.quanti);
};

// Bomba nascosta: l'unita' scelta piu' vicina al punto la piazza; "Esplodi" fa esplodere tutte le bombe del giocatore.
g_Commands["economia-bomba"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineBomba(player, data.entities || [], +cmd.x, +cmd.z);
};

g_Commands["economia-bomba-esplodi"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineEsplodiBombe(player);
};

// Mercati indicati dal giocatore (anche con il punto di raduno): da qui in poi per quei mercanti comanda lui.
const economia_setupTradeRoute = g_Commands["setup-trade-route"];
g_Commands["setup-trade-route"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaRottaManuale(data.entities || []);
	economia_setupTradeRoute(player, cmd, data);
};

g_Commands["economia-rotta"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineRotta(player, data.entities || [], !!cmd.automatico);
};

// Popolo > Lavoratori: chi e' fermo va a raccogliere la risorsa piu' vicina.
g_Commands["economia-mettilavoro"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaMettiAlLavoro(player, data.entities || []);
};

// Un computer che conosce l'economia si presenta all'inizio della partita (vedi Barter_economia.js).
g_Commands["economia-bot"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaBotAnnuncia(player);
};

// Ambasciatore: "dai" e "chiedi" (importo), "tradisci", "espelli", "accetta", "rifiuta", "ritira" e "rilancia" (numero della proposta).
// L'unita' puo' essere di un altro giocatore (chi ospita): i controlli li fa il gestore.
g_Commands["economia-ambasciatore"] = function(player, cmd, data)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaOrdineAmbasciatore(player, cmd.target, cmd.azione, cmd.importo, cmd.numero);
};

// Guida dal basso: un solo uomo, mosso con i tasti. Chi e' in formazione ne esce, come con un ordine dato a lui solo.
g_Commands["economia-guida"] = function(player, cmd, data)
{
	const unita = (data.entities || []).slice(0, 1);
	if (!unita.length)
		return;
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaGuidaOrdine(player, unita[0], cmd.azione, +cmd.x, +cmd.z, !!cmd.corre, +cmd.bersaglio || 0);
};
