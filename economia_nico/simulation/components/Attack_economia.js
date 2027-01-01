// Mod economia: un ambasciatore neutrale non si puo' attaccare e non puo' attaccare (Barter_ambasciatore.js).
// Vale per soldati, torri e draghi: tutti passano da qui prima di colpire.
const economia_CanAttack = Attack.prototype.CanAttack;
Attack.prototype.CanAttack = function(target, wantedTypes)
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	if (cmpBarter.economiaAmbasciatori && cmpBarter.economiaAmbasciatori.size &&
		(cmpBarter.EconomiaNeutrale(target) || cmpBarter.EconomiaNeutrale(this.entity)))
		return false;
	return economia_CanAttack.call(this, target, wantedTypes);
};

// Il colpo caricato di chi e' guidato (Barter_duello.js): vale per un solo colpo, sul bersaglio scelto dal giocatore.
const economia_PerformAttack = Attack.prototype.PerformAttack;
Attack.prototype.PerformAttack = function(type, target)
{
	const colpo = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaDuelloColpo(this.entity, type, target);
	if (!colpo)
		return economia_PerformAttack.call(this, type, target);
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	const modifiche = {};
	for (const danno in this.template[type].Damage || {})
		modifiche["Attack/" + type + "/Damage/" + danno] = [{ "affects": ["Unit"], "multiply": colpo.forza }];
	if (this.template[type].Projectile)
		modifiche["Attack/" + type + "/Projectile/Spread"] = [{ "affects": ["Unit"], "multiply": colpo.dispersione }];
	// Il danno e la mira si leggono nel momento del colpo: le modifiche durano solo questa chiamata.
	cmpModifiersManager.AddModifiers("economia-colpo", modifiche, this.entity);
	economia_PerformAttack.call(this, type, target);
	cmpModifiersManager.RemoveAllModifiers("economia-colpo", this.entity);
};
