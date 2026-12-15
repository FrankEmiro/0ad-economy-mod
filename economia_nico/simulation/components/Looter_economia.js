// Mod economia: chi uccide prende anche i denari. Il carico trasportato lo da' gia' il gioco.
const economia_Collect = Looter.prototype.Collect;
Looter.prototype.Collect = function(targetEntity)
{
	economia_Collect.call(this, targetEntity);
	const cmpPlayer = QueryOwnerInterface(this.entity, IID_Player);
	// Il giocatore 0 e' la natura: gli animali non prendono bottino.
	if (cmpPlayer && cmpPlayer.GetPlayerID() > 0 && Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaBottino(cmpPlayer, this.entity, targetEntity);
};
