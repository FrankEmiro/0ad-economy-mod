// Mod economia, spade, scudi e archi: oggetti di livello che una persona indossa.
// I pezzi li fanno le fucine (vedi Barter_officine.js) e stanno nel magazzino della citta'.
// - Il giocatore da' un pezzo del magazzino della citta' in cui sta l'unita' (gratis: il pezzo e' gia' costato
//   materie prime e lavoro), oppure accende "Ai tuoi uomini" e l'unita' lo compra da sola con la sua borsa.
// - Ogni giorno si paga la manutenzione: la cassa per i pezzi dati dal giocatore, la borsa per quelli comprati
//   da soli. Se non si paga il bonus si sospende; dopo ECONOMIA_GIORNI_SOSPESO giorni il pezzo si perde.
// - Spada, scudo e arco cambiano anche l'aspetto (pezzi del gioco, vedi crea_aspetto.py), come vestiti e gioielli dei civili.

const ECONOMIA_ASPETTI_SPADA = 3;     // aspetti diversi per ogni livello di spada
const ECONOMIA_GIORNI_SOSPESO = 5;    // giorni senza manutenzione prima di perdere il pezzo
const ECONOMIA_TIPI_EQUIP = ["spada", "lancia", "scudo", "arco"];
const ECONOMIA_MODIFICATORI_EQUIP = { "spada": "EconomiaSpada", "lancia": "EconomiaLancia", "scudo": "EconomiaScudo", "arco": "EconomiaArco" };

/** Il livello che conta adesso: zero se il bonus e' sospeso per manutenzione non pagata. Solo lettura. */
Barter.prototype.EconomiaLivelloEquip = function(scheda, tipo)
{
	return scheda.sospeso && scheda.sospeso[tipo] > 0 ? 0 : scheda[tipo] || 0;
};

/** Chi puo' indossare cosa: gli schiavi nulla; lo scudo solo i soldati; l'arco solo chi spara. Solo lettura. */
Barter.prototype.EconomiaPuoEquip = function(ent, tipo)
{
	const categoria = this.EconomiaCategoria(ent);
	if (!categoria || categoria === "schiavo")
		return false;
	if (tipo === "scudo" || tipo === "lancia")
		return ["fante", "cavaliere", "campione"].indexOf(categoria) !== -1;
	if (tipo === "arco")
		return !!Engine.QueryInterface(ent, IID_Identity)?.HasClass("Ranged");
	return true;
};

/** Dati per l'interfaccia. Solo lettura. */
Barter.prototype.EconomiaSpadaDati = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const dati = { "equip": {} };
	for (const tipo of ECONOMIA_TIPI_EQUIP)
	{
		const tabella = this.ECONOMIA_EQUIP[tipo].livelli;
		const livello = scheda && scheda[tipo] || 0;
		const sospeso = scheda && scheda.sospeso && scheda.sospeso[tipo] || 0;
		dati.equip[tipo] = {
			"livello": livello,
			"nome": livello ? tabella[livello - 1].nome : "",
			"bonus": livello ? tabella[livello - 1].bonus : 0,
			"manutenzione": livello ? tabella[livello - 1].manutenzione : 0,
			"sospeso": sospeso,
			"daSolo": !!(scheda && scheda.equipDaSolo && scheda.equipDaSolo[tipo]),
			"puo": this.EconomiaPuoEquip(ent, tipo),
			"prossima": livello < tabella.length ? tabella[livello] : null
		};
	}
	// Campi dei tempi in cui c'era solo la spada.
	const spada = dati.equip.spada;
	dati.spada = spada.livello;
	dati.spadaNome = spada.nome;
	dati.spadaBonus = spada.livello ? Math.round((spada.bonus - 1) * 100) : 0;
	dati.spadaManutenzione = spada.manutenzione;
	dati.spadaSpesa = scheda && scheda.spadaSpesa || 0;
	dati.spadaProssima = spada.prossima;
	dati.spadeTabella = this.ECONOMIA_EQUIP.spada.livelli;
	return dati;
};

/** I bonus di spada, scudo e arco sulle statistiche della persona. Si rifanno solo se il livello e' cambiato. */
Barter.prototype.EconomiaEffettiSpada = function(ent, scheda)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	if (!cmpModifiersManager)
		return;
	if (!scheda.equipApplicato)
		scheda.equipApplicato = {};
	for (const tipo of ECONOMIA_TIPI_EQUIP)
	{
		const nome = ECONOMIA_MODIFICATORI_EQUIP[tipo];
		const livello = this.EconomiaLivelloEquip(scheda, tipo);
		const presente = cmpModifiersManager.HasAnyModifier(nome, ent);
		if (presente && scheda.equipApplicato[tipo] === livello)
			continue;
		if (presente)
			cmpModifiersManager.RemoveAllModifiers(nome, ent);
		scheda.equipApplicato[tipo] = livello;
		if (!livello)
			continue;
		const bonus = this.ECONOMIA_EQUIP[tipo].livelli[livello - 1].bonus;
		const modifiche = {};
		for (const danno of ["Hack", "Pierce", "Crush"])
		{
			if (tipo === "spada")
				for (const attacco of ["Melee", "Ranged"])
					modifiche["Attack/" + attacco + "/Damage/" + danno] = [{ "affects": ["Unit"], "multiply": bonus }];
			else if (tipo === "lancia")
				modifiche["Attack/Melee/Damage/" + danno] = [{ "affects": ["Unit"], "multiply": bonus }];
			else if (tipo === "arco")
				modifiche["Attack/Ranged/Damage/" + danno] = [{ "affects": ["Unit"], "multiply": bonus }];
			else
				modifiche["Resistance/Entity/Damage/" + danno] = [{ "affects": ["Unit"], "add": bonus }];
		}
		cmpModifiersManager.AddModifiers(nome, modifiche, ent);
	}
};

/** Toglie un pezzo e quello che ne dipende. */
Barter.prototype.EconomiaTogliEquip = function(scheda, tipo)
{
	scheda[tipo] = 0;
	if (scheda.sospeso)
		delete scheda.sospeso[tipo];
	if (scheda.equipDaSolo)
		delete scheda.equipDaSolo[tipo];
	if (tipo === "spada")
	{
		delete scheda.spadaAspetto;
		scheda.spadaSpesa = 0;
	}
};

/**
 * Mette addosso a una persona un pezzo di un livello, prendendolo dal magazzino della citta' in cui si trova.
 * Con daBorsa paga la persona (prezzo di citta' scontato, i denari vanno in cassa); altrimenti e' un dono del
 * giocatore. Torna null se riesce, altrimenti il motivo.
 */
Barter.prototype.EconomiaDaiEquip = function(giocatore, cmpPlayer, ent, scheda, tipo, livello, daBorsa)
{
	const chiave = tipo + livello;
	const citta = this.EconomiaChiaveMagazzino(giocatore, ent);
	if (!citta)
		return "outside one of your cities";
	if (this.EconomiaScortaMerce(giocatore, citta, chiave) < 1)
		return "no piece in storage";
	const prezzoCitta = this.EconomiaPrezzoCitta(citta, chiave);
	if (daBorsa)
	{
		const prezzo = Math.max(1, Math.round(prezzoCitta * this.ECONOMIA_PREZZO_INTERNO));
		const manutenzione = this.ECONOMIA_EQUIP[tipo].livelli[livello - 1].manutenzione;
		if (scheda.borsa < prezzo + this.ECONOMIA_RISERVA_ACQUISTI + manutenzione * ECONOMIA_GIORNI_SOSPESO)
			return "purse too empty";
		scheda.borsa -= prezzo;
		this.EconomiaSegna(cmpPlayer, "merci", prezzo);
		cmpPlayer.AddResource("denari", prezzo);
	}
	this.EconomiaMuoviMerce(giocatore, citta, chiave, -1);
	this.EconomiaMuoviPrezzo(citta, chiave, 1, 1);
	scheda.spadaSpesa = tipo === "spada" ? (scheda.spadaSpesa || 0) + this.ECONOMIA_EQUIP.spada.livelli[livello - 1].prezzo : scheda.spadaSpesa;
	if (tipo === "spada" && !scheda.spada)
		scheda.spadaAspetto = (ent + (this.economiaSecondo || 0)) % ECONOMIA_ASPETTI_SPADA;
	scheda[tipo] = livello;
	if (scheda.sospeso)
		delete scheda.sospeso[tipo];
	if (!scheda.equipDaSolo)
		scheda.equipDaSolo = {};
	scheda.equipDaSolo[tipo] = !!daBorsa;
	return null;
};

/**
 * Ordine del giocatore: +1 sale di un livello (prende il pezzo dal magazzino della citta' dell'unita'),
 * -1 scende di uno (il pezzo tolto e' perso). Vale per tutte le unita' scelte che possono indossarlo.
 */
Barter.prototype.EconomiaOrdineSpada = function(giocatore, unita, verso, tipo)
{
	tipo = tipo || "spada";
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || (verso !== 1 && verso !== -1) || ECONOMIA_TIPI_EQUIP.indexOf(tipo) === -1)
		return;
	const tabella = this.ECONOMIA_EQUIP[tipo].livelli;
	let cambiate = 0;
	const motivi = {};
	for (const ent of unita)
	{
		const scheda = this.EconomiaMiaPersona(giocatore, ent);
		if (!scheda || !this.EconomiaPuoEquip(ent, tipo))
			continue;
		const livello = scheda[tipo] || 0;
		if (verso > 0)
		{
			if (livello >= tabella.length)
				continue;
			const motivo = this.EconomiaDaiEquip(giocatore, cmpPlayer, ent, scheda, tipo, livello + 1, false);
			if (motivo)
			{
				motivi[motivo] = (motivi[motivo] || 0) + 1;
				continue;
			}
		}
		else
		{
			if (!livello)
				continue;
			if (livello > 1)
				scheda[tipo] = livello - 1;
			else
				this.EconomiaTogliEquip(scheda, tipo);
		}
		++cambiate;
		this.EconomiaEffettiSpada(ent, scheda);
	}
	const elenco = Object.keys(motivi);
	if (elenco.length)
		this.EconomiaAvviso(giocatore, this.ECONOMIA_EQUIP[tipo].nome + " not given to " + elenco.reduce((n, m) => n + motivi[m], 0) +
			" units: " + elenco.map(m => m + " (" + motivi[m] + ")").join(", ") + ". The piece is taken from the storage of the city where the unit is.");
	if (cambiate)
		this.EconomiaAggiornaSpade();
};

/**
 * Il giorno di una persona: manutenzione dei suoi pezzi (la cassa, o la borsa per quelli comprati da soli);
 * se non si paga il bonus si sospende e dopo alcuni giorni il pezzo e' perso.
 */
Barter.prototype.EconomiaGiornoSpada = function(cmpPlayer, ent, scheda)
{
	let cambiato = false;
	let nonPagato = false;
	for (const tipo of ECONOMIA_TIPI_EQUIP)
	{
		const livello = scheda[tipo] || 0;
		if (!livello)
			continue;
		const costo = this.ECONOMIA_EQUIP[tipo].livelli[livello - 1].manutenzione;
		const daSolo = !!(scheda.equipDaSolo && scheda.equipDaSolo[tipo]);
		if (daSolo ? scheda.borsa >= costo : cmpPlayer.GetResourceCounts().denari >= costo)
		{
			if (daSolo)
			{
				scheda.borsa -= costo;
				this.EconomiaSegna(cmpPlayer, "merci", costo);
				cmpPlayer.AddResource("denari", costo);
			}
			else
			{
				this.EconomiaSegna(cmpPlayer, "doni", costo);
				cmpPlayer.AddResource("denari", -costo);
			}
			if (tipo === "spada")
				scheda.spadaSpesa = (scheda.spadaSpesa || 0) + costo;
			if (scheda.sospeso && scheda.sospeso[tipo])
			{
				delete scheda.sospeso[tipo];
				cambiato = true;
			}
			continue;
		}
		nonPagato = true;
		if (!scheda.sospeso)
			scheda.sospeso = {};
		scheda.sospeso[tipo] = (scheda.sospeso[tipo] || 0) + 1;
		cambiato = true;
		if (scheda.sospeso[tipo] >= ECONOMIA_GIORNI_SOSPESO)
			this.EconomiaTogliEquip(scheda, tipo);
	}
	if (!cambiato)
		return;
	this.EconomiaEffettiSpada(ent, scheda);
	this.EconomiaEffettiMerci(ent, scheda);
	if (!nonPagato)
		return;
	// Un solo avviso al giorno, anche se i pezzi sospesi sono molti.
	const giocatore = cmpPlayer.GetPlayerID();
	const giorno = Math.floor(this.economiaSecondo / 60);
	if (!this.economiaAvvisoSpade)
		this.economiaAvvisoSpade = {};
	if (this.economiaAvvisoSpade[giocatore] !== giorno)
	{
		this.economiaAvvisoSpade[giocatore] = giorno;
		this.EconomiaAvviso(giocatore, "There is no money to maintain swords, spears, shields or bows: the bonus is suspended, after " +
			ECONOMIA_GIORNI_SOSPESO + " days the piece is lost.");
	}
};

/**
 * Acquisto da soli (opzione "Ai tuoi uomini" per tipo): in una citta' propria compra il livello piu' alto
 * che il magazzino ha e la borsa permette, tenendo una riserva per la manutenzione.
 */
Barter.prototype.EconomiaAcquistiEquip = function(cmpPlayer, ent, categoria, scheda)
{
	if (!this.ECONOMIA_CATEGORIE[categoria].paga)
		return;
	const giocatore = cmpPlayer.GetPlayerID();
	const dati = this.EconomiaMagazzinoMerci(giocatore);
	for (const tipo of ECONOMIA_TIPI_EQUIP)
	{
		if (!dati.aiMiei[tipo] || !this.EconomiaPuoEquip(ent, tipo))
			continue;
		const tabella = this.ECONOMIA_EQUIP[tipo].livelli;
		for (let livello = tabella.length; livello > (scheda[tipo] || 0); --livello)
			if (this.EconomiaDaiEquip(giocatore, cmpPlayer, ent, scheda, tipo, livello, true) === null)
			{
				this.EconomiaEffettiSpada(ent, scheda);
				break;
			}
	}
};

/** Il livello piu' alto di vestiti o gioielli che la persona ha addosso (0 se nessuno). Solo lettura. */
Barter.prototype.EconomiaLivelloAbito = function(scheda, serie)
{
	if (!scheda.merci)
		return 0;
	for (let livello = this.ECONOMIA_ABITI[serie].livelli.length; livello > 0; --livello)
		if (scheda.merci[serie + livello] > 0)
			return livello;
	return 0;
};

/**
 * Una volta al secondo: cambia l'aspetto di chi ha ricevuto, tolto o cambiato spada, scudo, arco, vestiti o gioielli.
 * Sono pezzi gia' presenti nel gioco (vedi crea_aspetto.py): gruppi di varianti economiaSpada, economiaScudo,
 * economiaArco (soldati) ed economiaVesti, economiaGioielli (civili).
 */
Barter.prototype.EconomiaAggiornaSpade = function()
{
	if (!this.economiaUnita)
		return;
	for (const [ent, scheda] of this.economiaUnita)
	{
		const lancia = this.EconomiaLivelloEquip(scheda, "lancia");
		const scudo = this.EconomiaLivelloEquip(scheda, "scudo");
		const arco = this.EconomiaLivelloEquip(scheda, "arco");
		const vesti = this.EconomiaLivelloAbito(scheda, "vestiti");
		const gioielli = this.EconomiaLivelloAbito(scheda, "gioielli");
		const nulla = !scheda.spada && !lancia && !scudo && !arco && !vesti && !gioielli;
		// Si ricorda anche l'unita': una sostituita (promozione) va rivestita.
		const chiave = nulla ? (scheda.spadaVista !== undefined ? ent + ":0" : undefined) :
			ent + ":" + scheda.spada + ":" + scheda.spadaAspetto + ":" + lancia + ":" + scudo + ":" + arco + ":" + vesti + ":" + gioielli;
		if (chiave === undefined || scheda.spadaVista === chiave)
			continue;
		const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
		if (!cmpVisual)
			continue;
		scheda.spadaVista = chiave;
		cmpVisual.SetVariant("economiaSpada", scheda.spada ?
			"economia_spada_" + scheda.spada + "_" + scheda.spadaAspetto : "economia_senzaspada");
		// In mano c'e' una sola arma: la spada, se c'e', altrimenti la lancia.
		cmpVisual.SetVariant("economiaLancia", lancia && !scheda.spada ? "economia_lancia_" + lancia : "economia_senzalancia");
		cmpVisual.SetVariant("economiaScudo", scudo ? "economia_scudo_" + scudo : "economia_senzascudo");
		cmpVisual.SetVariant("economiaArco", arco ? "economia_arco_" + arco : "economia_senzaarco");
		cmpVisual.SetVariant("economiaVesti", vesti ? "economia_vesti_" + vesti : "economia_senzavesti");
		cmpVisual.SetVariant("economiaGioielli", gioielli ? "economia_gioielli_" + gioielli : "economia_senzagioielli");
		// Cambiare vestito ricostruisce il modello e perde il colore dei ricchi.
		if (scheda.livello)
			this.EconomiaColora(ent, scheda.livello);
	}
};
