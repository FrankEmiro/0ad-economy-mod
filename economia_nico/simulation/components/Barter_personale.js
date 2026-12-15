// Mod economia: scheda del singolo uomo. Paga e razione scelte dal giocatore,
// denari dati o tolti, e il conto degli ultimi giorni.

// La contentezza segue queste scelte: [moltiplicatore, punti di umore, nome del motivo].
const ECONOMIA_PAGHE_SCELTE = {
	"ridotta": [0.5, -15, "reduced pay"],
	"normale": [1, 0, ""],
	"generosa": [1.5, 8, "generous pay"],
	"doppia": [2, 14, "double pay"]
};
const ECONOMIA_RAZIONI = {
	"scarsa": [0.5, -12, "scant ration"],
	"normale": [1, 0, ""],
	"abbondante": [1.5, 8, "abundant ration"]
};
const ECONOMIA_PASSAGGIO = 10;            // denari dati o tolti con un clic
const ECONOMIA_UMORE_PER_TOLTI = 0.5;     // punti di umore persi per ogni denaro tolto
const ECONOMIA_GIORNI_DI_STORIA = 6;

Barter.prototype.EconomiaFattorePaga = function(scheda)
{
	return ECONOMIA_PAGHE_SCELTE[scheda && scheda.pagaScelta || "normale"][0];
};

Barter.prototype.EconomiaRazione = function(scheda, cibo)
{
	return Math.max(1, Math.round(cibo * ECONOMIA_RAZIONI[scheda && scheda.razione || "normale"][0]));
};

Barter.prototype.EconomiaMotiviPersonali = function(scheda)
{
	return [ECONOMIA_PAGHE_SCELTE[scheda.pagaScelta || "normale"], ECONOMIA_RAZIONI[scheda.razione || "normale"]]
		.filter(scelta => scelta[1]).map(scelta => [scelta[2], scelta[1]]);
};

/**
 * Una riga di storia: com'e' cambiata la borsa dal giorno prima. "altro" e' tutto
 * cio' che e' successo fuori dal giorno di paga (rendite, doni, bottino, guardie, acquisti di quote).
 */
Barter.prototype.EconomiaAnnota = function(scheda, inizio, spese)
{
	const riga = {
		"giorno": Math.floor(this.economiaSecondo / 60) + 1,
		"paga": scheda.borsa - inizio + spese,
		"spese": spese,
		"altro": inizio - (scheda.borsaFine === undefined ? inizio : scheda.borsaFine),
		"borsa": scheda.borsa
	};
	scheda.borsaFine = scheda.borsa;
	scheda.storia = (scheda.storia || []).concat([riga]).slice(-ECONOMIA_GIORNI_DI_STORIA);
};

/** Dati per la scheda. Solo lettura. */
Barter.prototype.EconomiaPersonale = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const quotePer = {};
	if (this.economiaQuote)
		for (const edificio of this.economiaQuote.values())
		{
			const quante = edificio.unita.filter(u => u === ent).length;
			if (quante)
				quotePer[edificio.tipo] = (quotePer[edificio.tipo] || 0) + quante;
		}
	return {
		"pagaScelta": scheda && scheda.pagaScelta || "normale",
		"razione": scheda && scheda.razione || "normale",
		"storia": scheda && scheda.storia || [],
		"quotePer": quotePer,
		"passaggio": ECONOMIA_PASSAGGIO
	};
};

/** Un ordine della scheda su una propria persona: "paga", "razione", "dai", "togli" o "tutto". */
Barter.prototype.EconomiaOrdinePersonale = function(giocatore, ent, ordine, valore)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	const scheda = this.EconomiaMiaPersona(giocatore, ent);
	// A uno schiavo si puo' cambiare solo la razione: non ha borsa ne' paga.
	if (!scheda || scheda.re || ordine !== "razione" && this.EconomiaCategoria(ent) === "schiavo")
		return;
	if (ordine === "paga" && ECONOMIA_PAGHE_SCELTE.hasOwnProperty(valore))
		scheda.pagaScelta = valore;
	else if (ordine === "razione" && ECONOMIA_RAZIONI.hasOwnProperty(valore))
		scheda.razione = valore;
	else if (ordine === "dai")
	{
		const importo = Math.min(ECONOMIA_PASSAGGIO, Math.floor(cmpPlayer.GetResourceCounts().denari));
		if (importo <= 0)
			return;
		this.EconomiaSegna(cmpPlayer, "doni", importo);
		cmpPlayer.AddResource("denari", -importo);
		scheda.borsa += importo;
	}
	else if (ordine === "togli" || ordine === "tutto")
	{
		const importo = Math.floor(ordine === "tutto" ? scheda.borsa : Math.min(ECONOMIA_PASSAGGIO, scheda.borsa));
		if (importo <= 0)
			return;
		scheda.borsa -= importo;
		this.EconomiaSegna(cmpPlayer, "prelievi", importo);
		cmpPlayer.AddResource("denari", importo);
		scheda.umore = Math.max(0, this.EconomiaUmoreValore(scheda) - Math.ceil(importo * ECONOMIA_UMORE_PER_TOLTI));
		this.EconomiaUmoreMostra(ent);
	}
};
