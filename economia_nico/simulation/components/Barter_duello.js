// Mod economia, combattimento di chi e' guidato dal basso (Barter_guida.js). Valgono le stesse regole per tutti:
// - parata: fermo, rivolto dove guarda il giocatore; i colpi che arrivano davanti fanno meno danno e costano fiato;
// - colpo caricato: tenendo premuto il clic su un nemico il colpo successivo e' piu' forte e costa fiato;
// - mira: per chi tira da lontano la carica rende il tiro soprattutto piu' preciso.
// Non c'e' nessun bonus fisso: senza fiato non si para e non si carica.
const ECONOMIA_DUELLO_CHI = ["civile", "schiavo", "fante", "cavaliere", "campione", "eroe"];
const ECONOMIA_DUELLO_PIENA = 1200;         // millisecondi per la carica piena
const ECONOMIA_DUELLO_COSTO = 3000;         // fiato speso da un colpo a carica piena
const ECONOMIA_DUELLO_MISCHIA = 1;          // danno in piu' a carica piena: il doppio
const ECONOMIA_DUELLO_TIRO = 0.5;
const ECONOMIA_DUELLO_MIRA = 0.8;           // dispersione del tiro tolta dalla mira piena
const ECONOMIA_DUELLO_VALE = 10000;         // un colpo preparato e non dato si perde
const ECONOMIA_DUELLO_LONTANO = 150;        // metri dal bersaglio
const ECONOMIA_DUELLO_ARCO = 0.5;           // coseno di 60 gradi: si para davanti, 60 gradi per lato
const ECONOMIA_DUELLO_VICINO = 12;          // metri: oltre, il colpo e' un tiro
const ECONOMIA_DUELLO_PARATO = 0.4;         // danno che passa in mischia
const ECONOMIA_DUELLO_PARATO_TIRO = 0.6;    // danno che passa da lontano
const ECONOMIA_DUELLO_PARATA_COSTO = 1000;  // fiato speso da ogni colpo parato

/** Chi sa parare e caricare: le persone, non navi, macchine, elefanti e animali. Solo lettura. */
Barter.prototype.EconomiaDuelloPuo = function(ent)
{
	return !!Engine.QueryInterface(ent, IID_Attack) && ECONOMIA_DUELLO_CHI.indexOf(this.EconomiaCategoria(ent)) !== -1;
};

/** Quanto e' carico il colpo, da 0 a 1, non oltre il fiato che resta. Solo lettura. */
Barter.prototype.EconomiaDuelloCarica = function(dati)
{
	return !dati.carica ? 0 :
		Math.min(1, (this.EconomiaGuidaOra() - dati.carica) / ECONOMIA_DUELLO_PIENA, this.EconomiaGuidaFiato(dati) / ECONOMIA_DUELLO_COSTO);
};

/** Vero se in questo momento tiene la parata. Solo lettura. */
Barter.prototype.EconomiaDuelloPara = function(ent)
{
	const dati = this.EconomiaGuidaDati(ent);
	return !!dati && !!dati.para;
};

/** Finisce la parata. */
Barter.prototype.EconomiaDuelloAbbassa = function(dati, cmpUnitAI)
{
	if (!dati.para)
		return;
	this.EconomiaGuidaConta(dati);
	dati.para = false;
	if (cmpUnitAI)
		cmpUnitAI.SetDefaultAnimationVariant();
};

/** Azioni: "para" (x, z: dove guarda), "nonpara", "carica", "scarica", "colpo" (bersaglio). Vero se l'azione era una di queste. */
Barter.prototype.EconomiaDuelloOrdine = function(giocatore, dati, cmpUnitAI, azione, x, z, bersaglio)
{
	if (["para", "nonpara", "carica", "scarica", "colpo"].indexOf(azione) === -1)
		return false;
	const ent = dati.ent;
	if (!this.EconomiaDuelloPuo(ent))
		return true;

	if (azione === "para")
	{
		if (dati.stanco || !Number.isFinite(x) || !Number.isFinite(z))
			return true;
		if (!dati.para)
		{
			// Dopo la parata riprende il nemico con cui stava combattendo.
			dati.riprende = cmpUnitAI.order?.type === "Attack" ? cmpUnitAI.order.data.target : 0;
			Engine.QueryInterface(cmpUnitAI.GetFormationController(), IID_Formation)?.RemoveMembers([ent]);
			cmpUnitAI.Stop(false);
			cmpUnitAI.SetAnimationVariant("combat");
			dati.para = true;
			dati.corre = false;
			dati.carica = 0;
			dati.colpo = null;
		}
		Engine.QueryInterface(ent, IID_UnitMotion)?.FaceTowardsPoint(x, z);
		return true;
	}
	if (azione === "nonpara")
	{
		const parava = dati.para;
		this.EconomiaDuelloAbbassa(dati, cmpUnitAI);
		if (parava && dati.riprende && this.EconomiaDuelloVicino(ent, dati.riprende))
			cmpUnitAI.Attack(dati.riprende, false);
		dati.riprende = 0;
		return true;
	}
	if (azione === "carica")
	{
		if (!dati.stanco && !dati.para)
		{
			dati.carica = this.EconomiaGuidaOra();
			// Chi carica il colpo non corre.
			if (dati.corre)
				cmpUnitAI.SetSpeedMultiplier(1);
			dati.corre = false;
		}
		return true;
	}

	const carica = this.EconomiaDuelloCarica(dati);
	dati.carica = 0;
	if (azione === "scarica" || !this.EconomiaDuelloVicino(ent, bersaglio))
		return true;
	this.EconomiaDuelloAbbassa(dati, cmpUnitAI);
	dati.colpo = carica ? { "bersaglio": bersaglio, "carica": carica, "scade": this.EconomiaGuidaOra() + ECONOMIA_DUELLO_VALE } : null;
	// Se lo sta gia' colpendo non ricomincia da capo: il prossimo colpo e' quello caricato.
	if (cmpUnitAI.order?.type !== "Attack" || cmpUnitAI.order.data.target !== bersaglio)
	{
		Engine.QueryInterface(cmpUnitAI.GetFormationController(), IID_Formation)?.RemoveMembers([ent]);
		cmpUnitAI.Attack(bersaglio, false);
	}
	return true;
};

/** Il bersaglio e' un'unita' nemica viva, a portata di vista. Solo lettura. */
Barter.prototype.EconomiaDuelloVicino = function(ent, bersaglio)
{
	const qui = Engine.QueryInterface(ent, IID_Position);
	const la = bersaglio && Engine.QueryInterface(bersaglio, IID_Position);
	return !!la && la.IsInWorld() && qui.IsInWorld() && Engine.QueryInterface(bersaglio, IID_Health)?.GetHitpoints() > 0 &&
		qui.GetPosition2D().distanceTo(la.GetPosition2D()) < ECONOMIA_DUELLO_LONTANO &&
		Engine.QueryInterface(ent, IID_Attack).CanAttack(bersaglio) &&
		// Solo cio' che il giocatore vede davvero: la nebbia di guerra vale anche dal basso.
		Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetLosVisibility(bersaglio, Engine.QueryInterface(ent, IID_Ownership).GetOwner()) === "visible";
};

/** Chiamata nel momento in cui parte un colpo: se era quello caricato ne restituisce la forza e lo consuma col suo fiato. */
Barter.prototype.EconomiaDuelloColpo = function(ent, tipo, bersaglio)
{
	const dati = this.EconomiaGuidaDati(ent);
	if (!dati || !dati.colpo || tipo !== "Melee" && tipo !== "Ranged")
		return null;
	const colpo = dati.colpo;
	if (colpo.bersaglio !== bersaglio)
		return null;
	dati.colpo = null;
	if (colpo.scade < this.EconomiaGuidaOra())
		return null;
	this.EconomiaGuidaConta(dati, colpo.carica * ECONOMIA_DUELLO_COSTO);
	return {
		"forza": 1 + colpo.carica * (tipo === "Melee" ? ECONOMIA_DUELLO_MISCHIA : ECONOMIA_DUELLO_TIRO),
		"dispersione": 1 - colpo.carica * ECONOMIA_DUELLO_MIRA
	};
};

/** Parte del danno che passa (1 = tutto). Chiamata a ogni colpo ricevuto: se e' parato toglie il fiato. */
Barter.prototype.EconomiaDuelloParato = function(ent, attaccante)
{
	const dati = this.EconomiaGuidaDati(ent);
	if (!dati || !dati.para)
		return 1;
	const qui = Engine.QueryInterface(ent, IID_Position);
	const la = Engine.QueryInterface(attaccante, IID_Position);
	if (!qui || !qui.IsInWorld() || !la || !la.IsInWorld())
		return 1;
	const dx = la.GetPosition2D().x - qui.GetPosition2D().x, dz = la.GetPosition2D().y - qui.GetPosition2D().y;
	const distanza = Math.euclidDistance2D(0, 0, dx, dz);
	const verso = qui.GetRotation().y;
	if (distanza && (dx * Math.sin(verso) + dz * Math.cos(verso)) / distanza < ECONOMIA_DUELLO_ARCO)
		return 1;
	this.EconomiaGuidaConta(dati, ECONOMIA_DUELLO_PARATA_COSTO);
	// Finito il fiato la guardia cede.
	if (!dati.fiato)
		this.EconomiaDuelloAbbassa(dati, Engine.QueryInterface(ent, IID_UnitAI));
	return distanza > ECONOMIA_DUELLO_VICINO ? ECONOMIA_DUELLO_PARATO_TIRO : ECONOMIA_DUELLO_PARATO;
};
