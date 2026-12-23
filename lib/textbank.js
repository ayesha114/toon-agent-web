// Built-in text used when no AI key is set, or the AI is busy.
const R = (a) => a[Math.floor(Math.random() * a.length)];

export const STICKER_BANK = {
  urdu: [
    ["واہ کیا بات ہے", "Wah kya baat hai", "Wow, what a thing", "happy"],
    ["ہاہاہا", "Hahaha", "Hahaha", "laugh"],
    ["کیا؟؟", "Kya??", "What??", "shocked"],
    ["امی بلا رہی ہیں", "Ammi bula rahi hain", "Mom is calling", "shocked"],
    ["چائے پی لیں؟", "Chai pee lein?", "Shall we have tea?", "happy"],
    ["سو رہا ہوں", "So raha hoon", "I'm sleeping", "sleepy"],
    ["جزاک اللہ", "JazakAllah", "Thank you (may God reward you)", "calm"],
    ["عید مبارک", "Eid Mubarak", "Happy Eid", "happy"],
    ["بس کر دو", "Bas kar do", "Stop it now", "talk"],
    ["مجھے کیا", "Mujhe kya", "Not my problem", "calm"],
    ["پکا؟", "Pakka?", "Sure?", "talk"],
    ["دل خوش ہو گیا", "Dil khush ho gaya", "Made my day", "laugh"],
  ],
  punjabi: [
    ["کی حال اے", "Ki haal ae", "How are you", "happy"],
    ["چل اوئے", "Chal oye", "Come on, you", "talk"],
    ["بلّے بلّے", "Balle balle", "Hooray", "laugh"],
    ["ہا جی؟", "Haan ji?", "Yes?", "shocked"],
    ["کوئی گل نئیں", "Koi gal nahin", "No worries", "calm"],
    ["رج کے سو", "Rajj ke so", "Sleep well", "sleepy"],
    ["اوئے ہوئے", "Oye hoye", "Oh my", "laugh"],
    ["چاء پی لو", "Chaa pee lo", "Have some tea", "happy"],
  ],
  english: [
    ["LOL", "LOL", "LOL", "laugh"],
    ["Seriously?!", "Seriously?!", "Seriously?!", "shocked"],
    ["Good morning", "Good morning", "Good morning", "happy"],
    ["On my way", "On my way", "On my way", "talk"],
    ["Thank you!", "Thank you!", "Thank you!", "happy"],
    ["Sleepy mode", "Sleepy mode", "Sleepy mode", "sleepy"],
    ["No comments", "No comments", "No comments", "calm"],
    ["Love it", "Love it", "Love it", "laugh"],
  ],
};

const IMG = {
  funny: [
    ["جب امی کو آن لائن آرڈر کا پتہ چلے", "Jab Ammi ko online order ka pata chale", "When Mom finds the online order", "Tag that friend"],
    ["شادی پر کھانا کھلنے کا انتظار", "Shaadi par khana khulne ka intezar", "Waiting for food at a wedding", "Relatable?"],
    ["لوڈ شیڈنگ اور کرکٹ فائنل", "Load shedding aur cricket final", "Load shedding during the final", "Every time!"],
  ],
  informative: [
    ["فون رات بھر چارج نہ کریں", "Phone raat bhar charge na karein", "Don't charge your phone overnight", "Save this tip"],
    ["طالب علموں کے لیے 3 پیسے کی عادتیں", "Students ke liye 3 paise ki aadatein", "3 money habits for students", "Swipe for more"],
    ["جعلی واٹس ایپ میسج پہچانیں", "Jaali WhatsApp message pehchanein", "Spot a fake WhatsApp message", "Share with family"],
  ],
  emotional: [
    ["ابو کی پرانی سائیکل", "Abbu ki purani cycle", "A father's old bicycle", "Some things money can't buy"],
    ["ماں کبھی نہیں تھکتی", "Maa kabhi nahin thakti", "A mother never gets tired", "Call your mother today"],
    ["دوست جس نے چپکے سے فیس دی", "Dost jis ne chupke se fees di", "The friend who paid my fee", "Real friends"],
  ],
  quote: [
    ["محنت کبھی رائیگاں نہیں جاتی", "Mehnat kabhi rayegan nahin jati", "Hard work never goes to waste", ""],
    ["مسکراہٹ صدقہ ہے", "Muskurahat sadqa hai", "A smile is charity", ""],
    ["وقت سب سے بڑا استاد ہے", "Waqt sab se bara ustad hai", "Time is the greatest teacher", ""],
  ],
};

export const IDEA_BANK = {
  funny: ["Ammi finds my online shopping parcel", "Waiting for food at a shaadi", "Load shedding in a cricket final", "Boss calls on Eid day", "Guests arrive without warning", "Exam result day at home", "Abbu vs the TV remote", "Cousin's wedding dance practice", "Rishta aunty visits", "Fixing the internet router"],
  informative: ["Don't charge your phone overnight", "3 money habits for students", "What happens if you skip breakfast", "Spot a fake WhatsApp message", "How to save electricity in summer", "Why drink water sitting down", "5 interview tips", "How to start freelancing", "Protect your phone from hackers", "Healthy desi breakfast ideas"],
  emotional: ["A father's old bicycle", "Mother waiting for a call", "Friend who paid my fee secretly", "Rickshaw driver returns a wallet", "Grandmother's last letter", "Teacher who believed in me", "Brother's sacrifice", "Old neighbour on Eid", "Father's first smartphone", "Sister's wedding farewell"],
};

export function bankImageText(mode, language) {
  const [ur, roman, en, sub] = R(IMG[mode] || IMG.funny);
  if (language === "english") return { headline: en, sub, roman: en, english: en };
  return { headline: ur, sub, roman, english: en };
}

export function bankStickers(language) {
  const list = STICKER_BANK[language] || STICKER_BANK.urdu;
  return [...list].sort(() => Math.random() - 0.5).slice(0, 8).map(([text, roman, english, expr]) => ({ text, roman, english, expr }));
}

const PRODUCE_IDEAS = {
  funny: ["Tamatar's price goes up and she becomes proud", "Aloo uncle refuses to leave the fridge", "Pyaz khala makes everyone cry at the wedding", "Samosa and pakora fight over the iftar plate", "Kela gets jealous of the new mango", "Chai cup gossips about the biscuits"],
  informative: ["Karela teacher explains why vegetables are healthy", "Aam explains how to pick a sweet mango", "Nimbu shows why vitamin C matters", "Anda explains protein for students", "Gajar explains good eyesight", "Chai cup explains too much sugar"],
  emotional: ["Old aloo is left alone in the fridge", "Mango waits all year for summer", "Little tomato loses her mother in the mandi", "Samosa remembers his grandfather's stall", "Kinnow sends money home from the city", "Chai cup misses the old dhaba"],
};

export function bankIdeas(mix, count, castType) {
  const modes = mix.length ? mix : ["funny", "informative", "emotional"];
  const BANK = castType === "produce" ? PRODUCE_IDEAS : IDEA_BANK;
  const used = new Set();
  return Array.from({ length: count }, (_, i) => {
    const mode = modes[i % modes.length];
    const pool = BANK[mode].filter((x) => !used.has(x));
    const topic = R(pool.length ? pool : BANK[mode]);
    used.add(topic);
    return { topic, mode };
  });
}
