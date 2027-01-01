// Mod economia: i mercanti scelgono da soli la rotta piu' conveniente. Se il giocatore indica un mercato, comanda il giocatore.
const ECONOMIA_ROTTA_ATTESA = 8;       // secondi da fermo prima di scegliere una rotta
const ECONOMIA_ROTTA_MIGLIORE = 1.25;  // a fine giro si cambia solo se la nuova rende almeno questo in piu'
const ECONOMIA_ROTTA_AFFOLLATA = 0.35; // quanto perde di valore una rotta per ogni mercante che la fa gia'
const ECONOMIA_ROTTA_FISSA = 40;       // metri aggiunti al viaggio: due mercati attaccati non devono vincere sempre

Barter.prototype.EconomiaRottaPrepara = function()
{
	if (!this.economiaRotteManuali)
	{
		this.economiaRotteManuali = new Set();
		this.economiaRotteFermi = new Map();
		this.economiaRotteNuove = new Map();
	}
};

/** Il giocatore ha scelto a mano: da qui in poi la rotta di questi mercanti non si tocca. */
Barter.prototype.EconomiaRottaManuale = function(entita)
{
	this.EconomiaRottaPrepara();
	for (const ent of entita)
		if (Engine.QueryInterface(ent, IID_Trader))
		{
			this.economiaRotteManuali.add(ent);
			this.economiaRotteNuove.delete(ent);
		}
};

Barter.prototype.EconomiaOrdineRotta = function(giocatore, entita, automatico)
{
	this.EconomiaRottaPrepara();
	for (const ent of entita)
	{
		if (!Engine.QueryInterface(ent, IID_Trader) || Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() !== giocatore)
			continue;
		if (!automatico)
		{
			this.EconomiaRottaManuale([ent]);
			continue;
		}
		this.economiaRotteManuali.delete(ent);
		this.economiaRotteFermi.delete(ent);
		const rotta = this.EconomiaRottaMigliore(ent);
		if (rotta)
			this.EconomiaRottaAssegna(ent, rotta);
	}
};

Barter.prototype.EconomiaStatoRotta = function(ent)
{
	const cmpPlayer = QueryOwnerInterface(ent, IID_Player);
	if (!Engine.QueryInterface(ent, IID_Trader) || !cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return null;
	return { "auto": !this.economiaRotteManuali || !this.economiaRotteManuali.has(ent) };
};

/** I mercati dove un mercante puo' andare da solo: suoi o di alleati, e senza nemici in citta'. */
Barter.prototype.EconomiaRottaMercati = function(ent, giocatore)
{
	const cmpTrader = Engine.QueryInterface(ent, IID_Trader);
	const cmpDiplomacy = QueryPlayerIDInterface(giocatore, IID_Diplomacy);
	if (!this.economiaCitta)
		this.EconomiaAggiornaCitta();
	return this.EconomiaElencoMercati().filter(mercato =>
	{
		const padrone = Engine.QueryInterface(mercato, IID_Ownership).GetOwner();
		if (padrone !== giocatore && !cmpDiplomacy.IsMutualAlly(padrone))
			return false;
		const dati = this.economiaCitta.get(this.EconomiaCittaDelMercato(mercato));
		return cmpTrader.CanTrade(mercato) && !(dati && dati.guerra);
	});
};

/** Quanto rende una rotta: affari all'andata e al ritorno piu' il guadagno del gioco, divisi per la strada da fare. */
Barter.prototype.EconomiaRottaValore = function(ent, cmpPlayer, a, b, affollamento)
{
	const cmpTrader = Engine.QueryInterface(ent, IID_Trader);
	const gioco = cmpTrader.CalculateGain(a, b);
	let valore = gioco && gioco.traderGain || 0;
	const cittaA = this.EconomiaCittaDelMercato(a);
	const cittaB = this.EconomiaCittaDelMercato(b);
	if (cittaA !== cittaB && this.economiaCitta.has(cittaA) && this.economiaCitta.has(cittaB))
		for (const [qui, la] of [[cittaA, cittaB], [cittaB, cittaA]])
		{
			const affare = this.EconomiaAffareMigliore(cmpPlayer, qui, la, this.EconomiaQuantiComprabili(cmpPlayer, qui));
			if (affare)
				valore += affare.margine;
		}
	const distanza = PositionHelper.DistanceBetweenEntities(a, b);
	return valore / (distanza + ECONOMIA_ROTTA_FISSA) / (1 + ECONOMIA_ROTTA_AFFOLLATA * affollamento);
};

/** Quanti altri mercanti del giocatore fanno gia' la rotta tra a e b. */
Barter.prototype.EconomiaRottaAffollamento = function(ent, giocatore, a, b)
{
	let quanti = 0;
	for (const altro of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		const cmpTrader = altro !== ent && Engine.QueryInterface(altro, IID_Trader);
		if (cmpTrader && cmpTrader.HasMarket(a) && cmpTrader.HasMarket(b))
			++quanti;
	}
	return quanti;
};

/** La rotta migliore per questo mercante ({ da, a, valore }), o null se non ci sono due mercati adatti. */
Barter.prototype.EconomiaRottaMigliore = function(ent)
{
	const cmpPlayer = QueryOwnerInterface(ent, IID_Player);
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPlayer || !cmpPosition || !cmpPosition.IsInWorld())
		return null;
	this.EconomiaPreparaArticoli();
	const giocatore = cmpPlayer.GetPlayerID();
	const mercati = this.EconomiaRottaMercati(ent, giocatore);
	let migliore = null;
	for (let i = 0; i < mercati.length; ++i)
		for (let j = i + 1; j < mercati.length; ++j)
		{
			let da = mercati[i], a = mercati[j];
			const valore = this.EconomiaRottaValore(ent, cmpPlayer, da, a, this.EconomiaRottaAffollamento(ent, giocatore, da, a));
			if (valore <= 0 || migliore && valore <= migliore.valore)
				continue;
			// Si parte dal mercato piu' vicino.
			if (PositionHelper.DistanceBetweenEntities(ent, a) < PositionHelper.DistanceBetweenEntities(ent, da))
				[da, a] = [a, da];
			migliore = { "da": da, "a": a, "valore": valore };
		}
	return migliore;
};

Barter.prototype.EconomiaRottaAssegna = function(ent, rotta)
{
	const cmpTrader = Engine.QueryInterface(ent, IID_Trader);
	const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
	if (!cmpTrader || !cmpUnitAI || !cmpTrader.CanTrade(rotta.da) || !cmpTrader.CanTrade(rotta.a))
		return;
	cmpTrader.StopTrading();
	cmpTrader.SetTargetMarket(rotta.da);
	cmpUnitAI.SetupTradeRoute(rotta.a);
};

/** A fine giro (di nuovo al primo mercato): true se conviene cambiare rotta. Il cambio avviene al secondo successivo. */
Barter.prototype.EconomiaRottaFineGiro = function(ent, arrivo)
{
	this.EconomiaRottaPrepara();
	const cmpTrader = Engine.QueryInterface(ent, IID_Trader);
	if (this.economiaRotteManuali.has(ent) || !cmpTrader || cmpTrader.GetFirstMarket() !== arrivo)
		return false;
	const cmpPlayer = QueryOwnerInterface(ent, IID_Player);
	const nuova = this.EconomiaRottaMigliore(ent);
	if (!cmpPlayer || !nuova)
		return false;
	const a = cmpTrader.GetFirstMarket(), b = cmpTrader.GetSecondMarket();
	if (cmpTrader.HasMarket(nuova.da) && cmpTrader.HasMarket(nuova.a))
		return false;
	// Una rotta attuale che passa in una citta' in guerra non vale piu' niente.
	const mercati = this.EconomiaRottaMercati(ent, cmpPlayer.GetPlayerID());
	const attuale = mercati.includes(this.EconomiaMercatoVero(a)) && mercati.includes(this.EconomiaMercatoVero(b)) ?
		this.EconomiaRottaValore(ent, cmpPlayer, a, b, this.EconomiaRottaAffollamento(ent, cmpPlayer.GetPlayerID(), a, b)) : 0;
	if (nuova.valore < attuale * ECONOMIA_ROTTA_MIGLIORE)
		return false;
	this.economiaRotteNuove.set(ent, nuova);
	return true;
};

/** Ogni secondo: applica i cambi di rotta e manda al lavoro i mercanti fermi. */
Barter.prototype.EconomiaRotteSecondo = function(unita)
{
	this.EconomiaRottaPrepara();
	for (const ent of unita)
	{
		if (!Engine.QueryInterface(ent, IID_Trader) || this.economiaRotteManuali.has(ent) || this.EconomiaGuidato(ent))
			continue;
		const nuova = this.economiaRotteNuove.get(ent);
		if (nuova)
		{
			this.economiaRotteNuove.delete(ent);
			this.EconomiaRottaAssegna(ent, nuova);
			continue;
		}
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		if (!cmpUnitAI || !cmpUnitAI.IsIdle() || !Engine.QueryInterface(ent, IID_Position)?.IsInWorld())
		{
			this.economiaRotteFermi.delete(ent);
			continue;
		}
		const secondi = (this.economiaRotteFermi.get(ent) || 0) + 1;
		this.economiaRotteFermi.set(ent, secondi);
		if (secondi < ECONOMIA_ROTTA_ATTESA)
			continue;
		this.economiaRotteFermi.set(ent, 0);
		const rotta = this.EconomiaRottaMigliore(ent);
		if (rotta)
			this.EconomiaRottaAssegna(ent, rotta);
	}
};

/** Quanti mercanti ha il giocatore e quanti scelgono la rotta da soli. Solo lettura. */
Barter.prototype.EconomiaContaRotte = function(giocatore)
{
	const mercanti = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore)
		.filter(ent => Engine.QueryInterface(ent, IID_Trader));
	return { "totale": mercanti.length, "auto": mercanti.filter(ent => this.EconomiaStatoRotta(ent).auto).length };
};
