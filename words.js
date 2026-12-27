// TikTok in Spanish: Aurora thinks in the English button names, and this file says how the same button is called in Spanish.
// A name that is not listed here is simply not recognised, and then nothing is clicked.
globalThis.AuroraWords={
 ES:{
  'Follow':['Seguir'],'Follow back':['Seguir también','Seguir a su vez'],'Following':['Siguiendo'],'Friends':['Amigos'],'Requested':['Solicitado','Solicitud enviada'],'Unfollow':['Dejar de seguir'],
  'Edit profile':['Editar perfil'],'Post':['Publicar'],'Comments':['Comentarios'],'Followers':['Seguidores']
 },
 // The English name of a button; any other text comes back unchanged.
 en(t){const s=String(t||'').replace(/\s+/g,' ').trim();return this.back.get(s)||s;},
 // The followers / following list in both languages, as a piece of a regular expression.
 list:source=>source==='followers'?'(?:followers|seguidores)':source==='following'?'(?:following|siguiendo|seguidos)':source
};
AuroraWords.back=new Map(Object.entries(AuroraWords.ES).flatMap(([k,v])=>v.map(x=>[x,k])));
