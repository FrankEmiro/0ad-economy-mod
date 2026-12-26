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
