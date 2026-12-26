// Mod economia, vendita automatica delle merci: ogni 10 secondi, in ogni citta' con un mercato, si vendono da
// soli i pezzi che avanzano nel magazzino. Il giocatore sceglie l'ordine (1 = per prima, 2, 3, 0 = mai) e quanti
// pezzi tenere per i propri uomini. Stessi prezzi e stesso margine della vendita a mano.
const ECONOMIA_AUTO_OGNI = 10;               // secondi tra un giro e l'altro
const ECONOMIA_AUTO_PEZZI = 3;               // vendite al massimo per citta' a ogni giro
const ECONOMIA_AUTO_LOTTO_MATERIA = 50;      // unita' di materia prima per vendita
const ECONOMIA_AUTO_RISERVA_MATERIA = 500;   // una materia prima non scende sotto
const ECONOMIA_AUTO_PRESSIONE_MINIMA = 0.65; // se le vendite hanno abbassato troppo il prezzo, si aspetta che risalga
const ECONOMIA_AUTO_RISERVE = [0, 3, 5, 10, 20];
const ECONOMIA_AUTO_RISERVA_INIZIALE = 5;    // pezzi per tipo di merce, in ogni citta'
// Prima il lusso, poi il consumo, per ultime le armi; le materie prime partono da "mai".
const ECONOMIA_AUTO_PRIORITA = {
	"food": 0, "wood": 0, "stone": 0, "metal": 0,
	"gioielli": 1, "vestiti": 1, "ceramiche": 1, "vino": 1,
	"pane": 2, "attrezzi": 2, "medicine": 2,
	"spada": 3, "lancia": 3, "scudo": 3, "arco": 3
};

/** Le scelte del giocatore, con i valori di partenza dove non ha scelto. Solo lettura. */
Barter.prototype.EconomiaVenditaMerciStato = function(giocatore)
{
	const cassa = this.economiaCasse && this.economiaCasse.get(giocatore);
	const dati = cassa && cassa.venditaMerci || {};
	return {
		"attiva": !dati.spenta,
		"riserva": dati.riserva === undefined ? ECONOMIA_AUTO_RISERVA_INIZIALE : dati.riserva,
		"priorita": Object.assign({}, ECONOMIA_AUTO_PRIORITA, dati.priorita),
		"oggi": Object.assign({ "pezzi": 0, "denari": 0 }, dati.oggi),
		"ieri": Object.assign({ "pezzi": 0, "denari": 0 }, dati.ieri)
	};
};

/** Ordine del giocatore: "attiva" (valore vero o falso), "priorita" (gruppo, valore 0-3), "riserva" (pezzi). */
Barter.prototype.EconomiaOrdineVenditaMerci = function(giocatore, azione, gruppo, valore)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !this.EconomiaAttivo(cmpPlayer))
		return;
	const cassa = this.EconomiaCassa(cmpPlayer);
	const dati = cassa.venditaMerci || (cassa.venditaMerci = {});
	if (azione === "attiva")
		dati.spenta = !valore;
	else if (azione === "riserva" && ECONOMIA_AUTO_RISERVE.includes(valore))
		dati.riserva = valore;
	else if (azione === "priorita" && ECONOMIA_AUTO_PRIORITA.hasOwnProperty(gruppo) && [0, 1, 2, 3].includes(valore))
	{
		dati.priorita = dati.priorita || {};
		dati.priorita[gruppo] = valore;
	}
};

/** Le citta' del giocatore che hanno un mercato (o porto) finito, ognuna una volta sola. */
Barter.prototype.EconomiaCittaConMercato = function(giocatore)
{
	const elenco = [];
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		if (!Engine.QueryInterface(ent, IID_Market) || Engine.QueryInterface(ent, IID_Foundation) ||
			!Engine.QueryInterface(ent, IID_Position)?.IsInWorld())
			continue;
		const citta = this.EconomiaCittaDelMercato(ent);
		if (this.economiaCitta.has(citta) && Engine.QueryInterface(citta, IID_Ownership)?.GetOwner() === giocatore && !elenco.includes(citta))
			elenco.push(citta);
	}
	return elenco;
};

/** Il prossimo articolo da vendere in una citta': prima la priorita', poi il prezzo piu' alto. null se non c'e' niente. */
Barter.prototype.EconomiaVenditaMerciScegli = function(cmpPlayer, citta, stato, articoli)
{
	const giocatore = cmpPlayer.GetPlayerID();
	const pressione = this.economiaCitta.get(citta).pressione;
	// La riserva vale per il tipo di merce: i quattro livelli di spada contano insieme.
	const totale = {};
	for (const a of articoli)
		if (a.merce)
			totale[a.gruppo] = (totale[a.gruppo] || 0) + this.EconomiaScorta(cmpPlayer, a.chiave, citta);
	let scelta = null;
	for (const a of articoli)
	{
		const priorita = stato.priorita[a.gruppo];
		if (!priorita || pressione[a.chiave] !== undefined && pressione[a.chiave] <= ECONOMIA_AUTO_PRESSIONE_MINIMA)
			continue;
		const quanti = a.merce ? 1 : ECONOMIA_AUTO_LOTTO_MATERIA;
		const scorta = this.EconomiaScorta(cmpPlayer, a.chiave, citta);
		// Cio' che il giocatore ha comprato da poco non si rivende: l'ha preso per usarlo.
		const comprati = this.EconomiaRipesca("comprato", this.EconomiaChiaveAffare(giocatore, a.chiave, citta), scorta, true).quanti;
		if (scorta - comprati < quanti || (a.merce ? totale[a.gruppo] - stato.riserva : scorta - ECONOMIA_AUTO_RISERVA_MATERIA) < quanti)
			continue;
		const prezzo = this.EconomiaQuotaScambio(citta, a.chiave, quanti, -1);
		if (prezzo < 1)
			continue;
		if (!scelta || priorita < scelta.priorita || priorita === scelta.priorita && prezzo > scelta.prezzo)
			scelta = { "articolo": a.chiave, "quanti": quanti, "priorita": priorita, "prezzo": prezzo };
	}
	return scelta;
};

Barter.prototype.EconomiaVenditaMerci = function(cmpPlayer)
{
	if (this.economiaSecondo % ECONOMIA_AUTO_OGNI !== 5 || !this.economiaCitta)
		return;
	const giocatore = cmpPlayer.GetPlayerID();
	const stato = this.EconomiaVenditaMerciStato(giocatore);
	if (!stato.attiva)
		return;
	const articoli = this.EconomiaElencoArticoli();
	let pezzi = 0;
	let denari = 0;
	for (const citta of this.EconomiaCittaConMercato(giocatore))
		for (let i = 0; i < ECONOMIA_AUTO_PEZZI; ++i)
		{
			const scelta = this.EconomiaVenditaMerciScegli(cmpPlayer, citta, stato, articoli);
			if (!scelta)
				break;
			this.EconomiaMuoviScorta(cmpPlayer, scelta.articolo, -scelta.quanti, citta);
			this.EconomiaMuoviPrezzo(citta, scelta.articolo, scelta.quanti, -1);
			denari += this.EconomiaIncassaVendita(cmpPlayer, scelta.articolo, citta, scelta.quanti, scelta.prezzo, "vendite");
			pezzi += scelta.quanti;
		}
	if (!pezzi)
		return;
	const cassa = this.EconomiaCassa(cmpPlayer);
	const dati = cassa.venditaMerci || (cassa.venditaMerci = {});
	dati.oggi = { "pezzi": stato.oggi.pezzi + pezzi, "denari": stato.oggi.denari + denari };
};

/** A fine giornata il conto di oggi diventa quello di ieri. */
Barter.prototype.EconomiaVenditaMerciGiorno = function(cassa)
{
	if (!cassa.venditaMerci)
		return;
	cassa.venditaMerci.ieri = cassa.venditaMerci.oggi || { "pezzi": 0, "denari": 0 };
	cassa.venditaMerci.oggi = { "pezzi": 0, "denari": 0 };
};
