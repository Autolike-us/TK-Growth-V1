// Reads facts about the open TikTok page: numbers, a profile's details, a video's details. It only reads what the page itself shows or carries.
globalThis.AuroraFacts={
 // TikTok's picture for accounts that never chose one.
 NO_PHOTO:/1594805258216454/,
 // "68.7K", "1,417", "5.463", "29 mil", "1,7 M" → a whole number; null when it is not a number.
 count(t){
  const m=String(t??'').replace(/\u00a0/g,' ').trim().match(/^([\d.,]+)\s*(K|M|B|mil|mill\.?|millones)?(?![\p{L}\d])/iu);if(!m||!/\d/.test(m[1]))return null;
  if(!m[2])return Number(m[1].replace(/[.,]/g,''));
  const u=m[2].toLowerCase(),n=Number(m[1].replace(',','.'));return Number.isFinite(n)?Math.round(n*(u==='k'||u==='mil'?1e3:u==='b'?1e9:1e6)):null;
 },
 // A TikTok video number starts with the moment it was made.
 time(url){const id=String(url||'').match(/\/(?:video|photo)\/(\d{15,})/)?.[1];if(!id)return null;const t=Number(BigInt(id)>>32n)*1000;return t>14e11&&t<Date.now()+864e5?t:null;},
 tooOld(url,days){if(!days)return false;const t=this.time(url);return t===null?null:Date.now()-t>days*864e5;},
 page(){try{return JSON.parse(document.getElementById('__UNIVERSAL_DATA_FOR_REHYDRATION__')?.textContent||'null')?.__DEFAULT_SCOPE__||{};}catch{return {};}},
 // null means "could not be read".
 profile(name,root,why){
  const num=v=>v===undefined||v===null||v===''||!Number.isFinite(Number(v))?null:Number(v);
  const i=this.page()['webapp.user-detail']?.userInfo,own=String(i?.user?.uniqueId||'').toLowerCase()===name?i:null,st=own?.stats||own?.statsV2;
  const img=root?.querySelector('[data-e2e="user-avatar"] img,[class*="Avatar" i] img,img[class*="Avatar" i]'),src=own?own.user.avatarLarger||own.user.avatarMedium||own.user.avatarThumb||'':img?.src;
  return {
   priv:typeof own?.user?.privateAccount==='boolean'?own.user.privateAccount:why==='the account is private'?true:why==='it has no videos'?false:root?.querySelector('[data-e2e="user-post-item"],a[href*="/video/"]')?false:null,
   photo:src===undefined?null:!!src&&!this.NO_PHOTO.test(src),
   followers:num(st?.followerCount)??this.count(root?.querySelector('[data-e2e="followers-count"]')?.textContent),
   videos:num(st?.videoCount)??(why==='it has no videos'?0:root?.querySelector('a[href*="/video/"],a[href*="/photo/"]')?1:null)
  };
 },
 wants:c=>!!(c.skipPrivate||c.skipNoPhoto||c.skipNoVideos||c.maxFollowers),
 // Why this account is left out, or null. What was asked for but cannot be read counts as a reason too: better one account less.
 reject(c,f){
  if(c.skipPrivate){if(f.priv===true)return 'private account';if(f.priv===null)return 'could not see whether the account is private';}
  if(c.skipNoPhoto){if(f.photo===false)return 'no profile photo';if(f.photo===null)return 'could not see the profile photo';}
  if(c.skipNoVideos){if(f.videos===0)return 'no videos';if(f.videos===null)return 'could not see whether it has videos';}
  if(c.maxFollowers){if(f.followers===null)return 'could not read the number of followers';if(f.followers>c.maxFollowers)return f.followers.toLocaleString('en-US')+' followers, more than your '+c.maxFollowers.toLocaleString('en-US');}
  return null;
 },
 video(url){
  const id=String(url||'').split('/').pop(),i=this.page()['webapp.video-detail']?.itemInfo?.itemStruct,s=i&&String(i.id)===id?i.statsV2||i.stats||{}:null,n=v=>v===undefined||v===null||v===''?null:Number(v);
  return s?{views:n(s.playCount),likes:n(s.diggCount),comments:n(s.commentCount),shares:n(s.shareCount),text:String(i.desc||'')}:{views:null,likes:null,comments:null,shares:null,text:''};
 },
 // Whose video this page was loaded for, from the page's own data; null when it does not say.
 owner(url){const i=this.page()['webapp.video-detail']?.itemInfo?.itemStruct;return i&&String(i.id)===String(url||'').split('/').pop()&&String(i.author?.uniqueId||'').toLowerCase()||null;},
 // The day on this computer's clock, as 2026-12-27.
 day(t){const d=new Date(t),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());},
 plain:t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim(),
 // Does the comment use one of the words? "price" also finds "prices"; accents and capitals do not matter.
 says(text,words){const t=' '+this.plain(text).replace(/[^\p{L}\p{N}]+/gu,' ')+' ';return words.some(w=>{const x=this.plain(w).replace(/[^\p{L}\p{N}]+/gu,' ').trim();return !!x&&(x.length<4?['']:['','s','es','n']).some(end=>t.includes(' '+x+end+' '));});}
};
