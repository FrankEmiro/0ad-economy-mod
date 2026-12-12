// Mod economia: contentezza di ogni persona, da 0 a 100.
// Una volta al giorno si avvicina al valore che le sue condizioni giustificano.
// Cambia il lavoro; sotto 20 comincia la rivolta (vedi Barter_nobili.js).

const ECONOMIA_UMORE_INIZIALE = 60;
const ECONOMIA_UMORE_BASE = 55;
const ECONOMIA_UMORE_SCHIAVITU = -15;
const ECONOMIA_UMORE_MINIMO_MANTENUTO = 40;  // soglia di "tranquillo"
const ECONOMIA_UMORE_SALITA = 8;          // punti al giorno, al massimo
const ECONOMIA_UMORE_DISCESA = 12;
const ECONOMIA_UMORE_PERSONE = ["civile", "fante", "cavaliere", "campione", "eroe", "schiavo"];
// Dal migliore al peggiore: [da quanti punti, chiave, nome, resa sul lavoro]
const ECONOMIA_UMORI = [
	[70, "contento", "happy", 1.1],
	[40, "tranquillo", "calm", 1],
	[20, "scontento", "unhappy", 0.85],
	[0, "rivolta", "in revolt", 0.85]
];
const ECONOMIA_UMORE_TASSE = { "0": 15, "0.1": 5, "0.25": -10, "0.4": -25 };

Barter.prototype.EconomiaSiMantiene = function(scheda)
{
	return !!scheda && !!scheda.siMantiene && !scheda.nobile;
};

Barter.prototype.EconomiaHaUmore = function(ent)
{
	return ECONOMIA_UMORE_PERSONE.indexOf(this.EconomiaCategoria(ent)) !== -1 && !this.economiaUnita?.get(ent)?.re;
};

Barter.prototype.EconomiaUmoreValore = function(scheda)
{
	return scheda && scheda.umore !== undefined ? scheda.umore : ECONOMIA_UMORE_INIZIALE;
};

Barter.prototype.EconomiaUmoreFascia = function(valore)
{
	return ECONOMIA_UMORI.find(fascia => valore >= fascia[0]);
};

/** Che cosa pesa sull'umore di una persona, in punti. Solo lettura. */
Barter.prototype.EconomiaUmoreMotivi = function(giocatore, ent, scheda)
{
	const motivi = [];
	const aggiungi = (testo, punti) => { if (punti) motivi.push([testo, punti]); };
	// Lo schiavo non ha paga, borsa ne' tasse: conta come lo si mantiene.
	const schiavo = this.EconomiaCategoria(ent) === "schiavo";
	if (schiavo)
		aggiungi("slavery", ECONOMIA_UMORE_SCHIAVITU);
	const cassa = !schiavo && this.economiaCasse && this.economiaCasse.get(giocatore);
	if (cassa)
	{
		const gruppo = this.EconomiaGruppoTassa(ent, this.EconomiaCategoria(ent));
		const aliquota = cassa.aliquote[gruppo];
		aggiungi("taxes (" + ({ "lavoratori": "workers", "mercanti": "merchants", "guerrieri": "warriors" }[gruppo] || gruppo) + ") at " + Math.round(aliquota * 100) + "%", ECONOMIA_UMORE_TASSE[aliquota]);
	}
	if (!scheda)
		return motivi;
	if (scheda.senzaCibo)
		aggiungi("hunger", -20 - 10 * Math.min(3, scheda.senzaCibo - 1));
	if (scheda.senzaLegna)
		aggiungi("cold", -10 - 5 * Math.min(2, scheda.senzaLegna - 1));
	if (scheda.pagaMancata)
		aggiungi("missed pay", -25);
	for (const [testo, punti] of this.EconomiaMotiviPersonali(scheda))
		aggiungi(testo, punti);
	if (!schiavo && !scheda.borsa)
		aggiungi("empty purse", -10);
	aggiungi("wealth", 5 * (scheda.livello || 0));
	for (const [testo, punti] of this.EconomiaMotiviMerci(scheda))
		aggiungi(testo, punti);
	for (const [testo, punti] of this.EconomiaMotiviPolitica(giocatore, ent, scheda, schiavo))
		aggiungi(testo, punti);
	for (const [testo, punti] of this.EconomiaMotiviLeggi(giocatore, ent, scheda, schiavo))
		aggiungi(testo, punti);
	if (this.EconomiaQuoteDi(ent))
		aggiungi("shares owned", 5);
	if (!schiavo && scheda.signore !== undefined)
		aggiungi("has a lord", 5);
	if (scheda.nobile && this.EconomiaFeudiDi(ent))
		aggiungi("has a fief", 5);
	if (scheda.nobile)
		aggiungi("noble title", 10);
	else if (scheda.carriera === "notabile")
		aggiungi("notable rank", 5);
	const cmpHealth = Engine.QueryInterface(ent, IID_Health);
	if (cmpHealth && cmpHealth.GetHitpoints() < cmpHealth.GetMaxHitpoints() / 2)
		aggiungi("wounds", -10);
	// Chi si mantiene da se' non scende sotto "tranquillo". I nobili no: restano un pericolo se scontenti.
	if (this.EconomiaSiMantiene(scheda))
		aggiungi("supports themselves", Math.max(0, ECONOMIA_UMORE_MINIMO_MANTENUTO - motivi.reduce((somma, motivo) => somma + motivo[1], ECONOMIA_UMORE_BASE)));
	return motivi;
};

Barter.prototype.EconomiaUmoreMeta = function(motivi)
{
	return Math.max(0, Math.min(100, motivi.reduce((somma, motivo) => somma + motivo[1], ECONOMIA_UMORE_BASE)));
};

/** Dati per l'interfaccia. Solo lettura. */
Barter.prototype.EconomiaUmore = function(ent)
{
	if (!this.EconomiaHaUmore(ent))
		return { "umore": null };
	const giocatore = Engine.QueryInterface(ent, IID_Ownership).GetOwner();
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const valore = this.EconomiaUmoreValore(scheda);
	const fascia = this.EconomiaUmoreFascia(valore);
	const motivi = this.EconomiaUmoreMotivi(giocatore, ent, scheda);
	return {
		"umore": valore,
		"umoreChiave": fascia[1],
		"umoreNome": fascia[2],
		"umoreResa": fascia[3],
		"umoreMeta": this.EconomiaUmoreMeta(motivi),
		"umoreMotivi": motivi
	};
};

/** Il passo di un giorno. */
Barter.prototype.EconomiaUmoreGiorno = function(giocatore, ent, scheda)
{
	if (!this.EconomiaHaUmore(ent))
		return;
	const valore = this.EconomiaUmoreValore(scheda);
	const meta = this.EconomiaUmoreMeta(this.EconomiaUmoreMotivi(giocatore, ent, scheda));
	scheda.umore = valore + Math.max(-ECONOMIA_UMORE_DISCESA, Math.min(ECONOMIA_UMORE_SALITA, meta - valore));
	// Il minimo vale subito, senza aspettare la salita di qualche giorno.
	if (this.EconomiaSiMantiene(scheda))
		scheda.umore = Math.max(scheda.umore, ECONOMIA_UMORE_MINIMO_MANTENUTO);
	this.EconomiaUmoreMostra(ent);
};

Barter.prototype.EconomiaEffettiUmore = function(ent, scheda)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	const fascia = this.EconomiaUmoreFascia(this.EconomiaUmoreValore(scheda));
	for (const [nome, resa] of [["EconomiaContento", 1.1], ["EconomiaScontento", 0.85]])
	{
		const attivo = fascia[3] === resa;
		const presente = cmpModifiersManager.HasAnyModifier(nome, ent);
		if (attivo && !presente)
			cmpModifiersManager.AddModifiers(nome, {
				"ResourceGatherer/BaseSpeed": [{ "affects": ["Unit"], "multiply": resa }],
				"Builder/Rate": [{ "affects": ["Unit"], "multiply": resa }]
			}, ent);
		else if (!attivo && presente)
			cmpModifiersManager.RemoveAllModifiers(nome, ent);
	}
};

/** Quando la faccia cambia si aggiornano il lavoro e il disegno sopra la testa. */
Barter.prototype.EconomiaUmoreMostra = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	if (!scheda || !this.EconomiaHaUmore(ent))
		return;
	const chiave = this.EconomiaUmoreFascia(this.EconomiaUmoreValore(scheda))[1];
	if (scheda.faccia === chiave)
		return;
	scheda.faccia = chiave;
	this.EconomiaEffettiUmore(ent, scheda);
	const cmpStatusBars = Engine.QueryInterface(ent, IID_StatusBars);
	if (cmpStatusBars)
		cmpStatusBars.RegenerateSprites();
};
