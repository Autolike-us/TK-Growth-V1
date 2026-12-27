// Reply helper: suggests an answer to a comment from simple rules and the person's own saved answers. Nothing is sent anywhere, and no facts (prices, addresses) are made up.
globalThis.AuroraReplies={
 KINDS:{
  problem:/\b(scam|fraud|fake|refund|broken|never arrived|not arrived|terrible|awful|worst|estafa|fraude|reembolso|devolucion|roto|rota|no llego|no me llego|pesimo|horrible|mala calidad)\b/,
  price:/\b(price|prices|cost|costs|how much|precio|precios|cuanto|costo|cuesta|vale|cotiza\w*)\b/,
  shipping:/\b(ship|ships|shipping|deliver|delivery|envio|envios|envian|entrega\w*|mandan)\b/,
  where:/\b(where|buy|link|order|store|shop|donde|comprar|pedido|tienda|ubicacion|direccion)\b/,
  love:/\b(love|beautiful|nice|great|wow|amazing|awesome|cool|perfect|cute|hermos\w+|lind\w+|bonit\w+|genial|excelente|increible|encanta|me gusta|felicidades|bravo)\b|[❤😍🔥👏🥰💖💯🙌]/u
 },
 TEXT:{
  en:{problem:['I’m sorry about that. Please send me a message with the details so I can help.'],price:['Thanks for asking! Tell me what you need and I’ll send you the price.'],shipping:['Thanks for asking! Which city are you in? I’ll check it for you.'],where:['Thanks for your interest! Send me a message and I’ll show you how to get it.'],
   love:['Thank you so much! 💛','That means a lot, thank you! 🙌','So happy you like it! Thank you 😊'],question:['Good question! Let me check and I’ll answer you here.'],other:['Thanks for your comment! 🙌','Thank you for stopping by! 😊']},
  es:{problem:['Lamento mucho eso. Mándame un mensaje con los detalles para poder ayudarte.'],price:['¡Gracias por preguntar! Dime qué necesitas y te paso el precio.'],shipping:['¡Gracias por preguntar! ¿En qué ciudad estás? Lo reviso y te digo.'],where:['¡Gracias por tu interés! Mándame un mensaje y te digo cómo conseguirlo.'],
   love:['¡Muchas gracias! 💛','¡Significa mucho, gracias! 🙌','¡Qué bueno que te gustó! Gracias 😊'],question:['¡Buena pregunta! Lo reviso y te respondo aquí.'],other:['¡Gracias por tu comentario! 🙌','¡Gracias por pasar por aquí! 😊']}
 },
 lang(t){const s=String(t||'').toLowerCase();return /[ñ¿¡áéíóúü]/.test(s)||/\b(que|como|donde|cuanto|precio|gracias|hola|muy|para|por|con|una|esta|los|las|me|envio|bonito|lindo|quiero)\b/.test(s)?'es':'en';},
 kind(t){const s=String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');for(const [k,re] of Object.entries(this.KINDS))if(re.test(s))return k;return /[?¿]/.test(s)?'question':'other';},
 hash(t){let h=0;for(const c of String(t))h=(h*31+c.codePointAt(0))|0;return Math.abs(h);},
 // `mine`: the person's own answers, for example {price:'…',shipping:'…',where:'…'}. They come first.
 suggest(text,mine={}){const kind=this.kind(text),lang=this.lang(text),own=String(mine[kind]||'').trim(),l=this.TEXT[lang][kind];return {kind,lang,own:!!own,text:own||l[this.hash(text)%l.length]};}
};
