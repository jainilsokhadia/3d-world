// What your own hero says back, depending on how they were spoken to. Each hero has their own style.
// Gaali back only to people who swore first, and only while strong language is on.
import { pick } from './core.js';

const R = {
  raju: {
    polite: ['Haan ji, shukriya!', 'Chai pe milte hain, bhai', 'Aap bhi khush raho!', 'Bas thoda jugaad chal raha hai'],
    sarcastic: ['Haan haan, tu hi Sachin hai', 'Taane maar, par chai bhi pila', 'Bahut hasi aayi, ha ha ha', 'Tera road hai toh registry dikha'],
    rude: ['Abey ja na, chaman chutiye!', 'Zyada bola toh chai mein namak daal dunga, bhosdike!', 'Teri toh, lodu!', 'Chal hatt, gandu!'],
    rudeMild: ['Abey ja na, bewakoof!', 'Chal hatt, ullu ke patthe!', 'Zyada bola toh chai band!'],
    umpire: ['Umpire ji, no ball nahi, no brake tha', 'Third umpire ko chai pe bulao', 'Sorry umpire ji, dil se!'],
    aus: ['Sorry mate, chai pi lo!', 'No problem, mate. Jugaad hai!', 'Mate, India mein aise hi chalta hai'],
    animal: ['Bhai, thoda side please', 'Aaram se, main nikal raha hu'],
  },
  pinky: {
    polite: ['Thank you, sweetie!', 'Aww, sabko pyaar!', 'Stunt queen hu, darr mat', 'Selfie lena hai toh line mein aao'],
    sarcastic: ['Itna jalna hai toh AC laga lo', 'Haan uncle, aapka hi zamana tha', 'Wow, kitna original joke hai', 'Jealous? Lagta hai!'],
    rude: ['Shakal dekhi hai apni, lodu?', 'Chup kar, chutiye!', 'Bhosdike, pehle chalna seekh!', 'Gandu kahin ka, hatt!'],
    rudeMild: ['Shakal dekhi hai apni?', 'Chup kar, nalayak!', 'Pehle chalna seekh, gadhe!'],
    umpire: ['Umpire bhaiya, replay dekh lo, main innocent hu', 'Ye no ball nahi, ye style tha', 'Sorry, sorry, crown gir gaya tha!'],
    aus: ['Sorry darling, India mein aisa hi hota hai!', 'Calm down, mate, smile karo', 'Relax, mate, it was a stunt!'],
    animal: ['Hi cutie!', 'Photo please?'],
  },
  bunty: {
    polite: ['Cool hai bro', 'Respect, bhai', 'Chill maar, sab set hai', 'Thanks bro, follow kar lena'],
    sarcastic: ['Abey bas kar, roast nahi chahiye', 'Comedy show chal raha hai kya?', 'Tera mazaak, mera stunt, dono flop', 'Ok boomer'],
    rude: ['Gandu, side mein khada reh!', 'Tu jaanta nahi main kaun hu, chutiye!', 'Bhosdike, aankh khol ke chal!', 'Andhe lode, tu dekh ke chal!'],
    rudeMild: ['Side mein khada reh, bro!', 'Tu jaanta nahi main kaun hu!', 'Aankh khol ke chal, gadhe!'],
    umpire: ['Umpire bro, DRS le raha hu', 'Ye wide nahi, ye swag tha', 'Sorry ref, shades mein dikha nahi'],
    aus: ['Chill, mate, it was a stunt', 'Bro, sledging mat kar', 'Sorry mate, no brakes, only vibes'],
    animal: ['Chill kar bro', 'Nice, bro'],
  },
  golu: {
    polite: ['Thank you, uncle!', 'Main chhota hu par stunt bada hai!', 'Aap bahut ache ho', 'Mummy ko mat batana please'],
    sarcastic: ['Aap bhi na, uncle', 'Hehe, aapse toh accha hi chalaata hu', 'Itna gussa sehat ke liye theek nahi', 'Mujhe toh pata hi nahi tha!'],
    rude: ['Aap bhi na... chutiye uncle!', 'Gandu bhaiya, mummy ko bataunga!', 'Abey lodu, main chhota hu, tu bada bewakoof!'],
    rudeMild: ['Aap bhi na... gande uncle!', 'Mummy ko bataunga!', 'Main chhota hu, aap bade bewakoof!'],
    umpire: ['Sorry umpire uncle, galti se hua!', 'Out mat do please, mummy daategi', 'Free hit? Yay!'],
    aus: ['Sorry mister, kangaroo dekhne aaya tha', 'Hello mate! Autograph doge?', 'Hehe, sorry mate!'],
    animal: ['Hehe, hello!', 'Kitna cute hai!'],
  },
};
export function replyFor(charId, tone, strong) {
  const r = R[charId] || R.raju;
  if (tone === 'rude') return pick(strong ? r.rude : r.rudeMild);
  return pick(r[tone] || r.polite);
}
