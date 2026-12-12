// Mod economia: la forza dei nobili. Chi diventa nobile diventa molto piu' robusto e piu' forte nei colpi;
// il generale e' il piu' forte dei nobili; il Re cresce con ogni nobile fedele (fino a 10) e resta sempre il primo.
// "Attacco" = danno di un colpo corpo a corpo (taglio); chi spara moltiplica il danno a distanza.
// Nello stato si tiene solo una chiave semplice (scheda.forzaChiave), cosi' il salvataggio la conserva.

const ECONOMIA_FORZA_NOBILE = { "salute": 400, "attacco": 22, "distanza": 2.0 };
const ECONOMIA_FORZA_GENERALE = { "salute": 700, "attacco": 25, "distanza": 2.2 };
const ECONOMIA_FORZA_RE = { "salute": 1000, "attacco": 27, "distanza": 2.4 };
const ECONOMIA_FORZA_RE_SALUTE = 50;       // salute in piu' per ogni nobile fedele
const ECONOMIA_FORZA_RE_ATTACCO = 0.03;    // attacco in piu' (frazione) per ogni nobile fedele
const ECONOMIA_FORZA_RE_MASSIMO = 10;      // nobili che contano
const ECONOMIA_FORZA_MARGINE = 0.95;       // un nobile non supera mai questa parte della forza del Re

/** Quanto i pezzi indossati moltiplicano il colpo corpo a corpo (spada e lancia). Solo lettura. */
Barter.prototype.EconomiaFattoreArmi = function(scheda)
{
	let fattore = 1;
	for (const tipo of ["spada", "lancia"])
	{
		const livello = this.EconomiaLivelloEquip(scheda, tipo);
		if (livello)
			fattore *= this.ECONOMIA_EQUIP[tipo].livelli[livello - 1].bonus;
	}
	return fattore;
};

/** Una volta al secondo: da' (o toglie) la forza ai nobili e al Re di questo giocatore. */
Barter.prototype.EconomiaForzaSecondo = function(giocatore, unita)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	if (!cmpModifiersManager || !this.economiaUnita)
		return;

	let nobili = 0;
	for (const ent of unita)
		if (this.EconomiaCandidato(giocatore, ent))
			++nobili;
	const conta = Math.min(nobili, ECONOMIA_FORZA_RE_MASSIMO);
	const re = this.EconomiaRe(giocatore);
	const generale = this.EconomiaTitolare(giocatore, "generale");

	// Colpo del Re (con le sue armi): il tetto per tutti i nobili.
	// Il valore e' sostitutivo ("replace"), quindi le armi indossate si contano qui dentro.
	const schedaRe = re && this.economiaUnita.get(re);
	const attaccoRe = ECONOMIA_FORZA_RE.attacco * (1 + ECONOMIA_FORZA_RE_ATTACCO * conta) *
		(schedaRe ? this.EconomiaFattoreArmi(schedaRe) : 1);
	const tetto = attaccoRe * ECONOMIA_FORZA_MARGINE;

	const tutti = re ? unita.concat(unita.indexOf(re) === -1 ? [re] : []) : unita;
	for (const ent of tutti)
	{
		const scheda = this.economiaUnita.get(ent);
		if (!scheda)
			continue;
		let forza = null;
		if (scheda.re && ent === re)
			forza = {
				"salute": ECONOMIA_FORZA_RE.salute + ECONOMIA_FORZA_RE_SALUTE * conta,
				"attacco": attaccoRe, "distanza": ECONOMIA_FORZA_RE.distanza * (1 + ECONOMIA_FORZA_RE_ATTACCO * conta)
			};
		else if (this.EconomiaCandidato(giocatore, ent))
		{
			const base = ent === generale ? ECONOMIA_FORZA_GENERALE : ECONOMIA_FORZA_NOBILE;
			const armi = this.EconomiaFattoreArmi(scheda);
			// Con le armi il nobile cresce, ma il colpo non supera il tetto del Re.
			forza = { "salute": base.salute, "attacco": Math.min(base.attacco * armi, tetto), "distanza": base.distanza };
		}

		if (!forza)
		{
			if (scheda.forzaChiave)
			{
				cmpModifiersManager.RemoveAllModifiers("EconomiaForza", ent);
				delete scheda.forzaChiave;
			}
			continue;
		}

		const chiave = Math.round(forza.salute) + "|" + forza.attacco.toFixed(2) + "|" + forza.distanza.toFixed(2);
		if (scheda.forzaChiave === chiave && cmpModifiersManager.HasAnyModifier("EconomiaForza", ent))
			continue;
		cmpModifiersManager.RemoveAllModifiers("EconomiaForza", ent);
		const modifiche = { "Health/Max": [{ "affects": ["Unit", "Hero"], "replace": Math.round(forza.salute) }] };
		modifiche["Attack/Melee/Damage/Hack"] = [{ "affects": ["Unit", "Hero"], "replace": forza.attacco }];
		modifiche["Attack/Melee/Damage/Pierce"] = [{ "affects": ["Unit", "Hero"], "replace": 0 }];
		for (const danno of ["Hack", "Pierce", "Crush"])
			modifiche["Attack/Ranged/Damage/" + danno] = [{ "affects": ["Unit", "Hero"], "multiply": forza.distanza }];
		cmpModifiersManager.AddModifiers("EconomiaForza", modifiche, ent);
		scheda.forzaChiave = chiave;
	}
};
