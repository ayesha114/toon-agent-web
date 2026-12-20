// Sample used when no script API key is set, so the site still works after deploy.
const AMMI = "Pakistani mother, about 50, kind round face, light-green cotton shalwar kameez, white dupatta on head";
const ALI = "Pakistani young man, about 24, short black hair, light stubble, grey hoodie";

const SAMPLES = {
  funny: {
    title: "Ammi vs Online Order",
    hook: "Ali ne online jootay mangwaye… Ammi ne darwaza khola.",
    characters: [{ name: "Ammi", look: AMMI }, { name: "Ali", look: ALI }],
    scenes: [
      { setting: "Lahore house gate, afternoon", action: "Ammi takes a parcel from a rider and frowns at the price slip.",
        lines: [{ speaker: "Ammi", text: "پانچ ہزار کے جوتے؟ علی! باہر آؤ!", roman: "Paanch hazaar ke jootay? Ali! Bahar aao!", english: "Five thousand for shoes? Ali! Come out!" }] },
      { setting: "Living room", action: "Ali rushes in smiling, Ammi holds the box behind her back.",
        lines: [{ speaker: "Ali", text: "امی یہ سیل میں تھے، بہت سستے!", roman: "Ammi ye sale mein thay, bohat sastay!", english: "Mom, they were on sale, very cheap!" }] },
      { setting: "Living room", action: "Ammi opens the box: only one shoe inside. Ali freezes.",
        lines: [{ speaker: "Ammi", text: "ہاں، اتنے سستے کہ ایک ہی آیا ہے۔", roman: "Haan, itnay sastay ke aik hi aaya hai.", english: "Yes, so cheap that only one came." }] },
    ],
  },
  informative: {
    title: "Pani khare ho kar peena?",
    hook: "Kya khare ho kar pani peena nuqsan deh hai?",
    characters: [{ name: "Doctor Sana", look: "Pakistani female doctor, about 35, white coat over navy kameez, stethoscope, hijab" }],
    scenes: [
      { setting: "Clinic room, soft daylight", action: "Doctor looks into camera, raising an eyebrow.",
        lines: [{ speaker: "Doctor Sana", text: "کیا آپ بھی کھڑے ہو کر پانی پیتے ہیں؟", roman: "Kya aap bhi kharay ho kar pani peetay hain?", english: "Do you also drink water standing up?" }] },
      { setting: "Clinic room", action: "She sits and pours water into a glass slowly.",
        lines: [{ speaker: "Doctor Sana", text: "آرام سے، بیٹھ کر اور تین سانس میں پینا بہتر عادت ہے۔", roman: "Aaram se, baith kar aur teen saans mein peena behtar aadat hai.", english: "Calmly, sitting, in three sips is the better habit." }] },
      { setting: "Clinic room", action: "She smiles and points at the viewer.",
        lines: [{ speaker: "Doctor Sana", text: "سب سے ضروری: دن میں آٹھ گلاس۔ شیئر کریں!", roman: "Sab se zaroori: din mein aath glass. Share karein!", english: "Most important: eight glasses a day. Share!" }] },
    ],
  },
  emotional: {
    title: "Abbu ki purani cycle",
    hook: "Har roz Abbu cycle par office jatay thay…",
    characters: [{ name: "Abbu", look: "Pakistani father, about 60, grey beard, white shalwar kameez, brown waistcoat, old glasses" }, { name: "Ali", look: ALI }],
    scenes: [
      { setting: "Narrow street at dawn", action: "Abbu pushes an old rusty bicycle, sweat on forehead.",
        lines: [{ speaker: "Ali", text: "ابو تیس سال اسی سائیکل پر دفتر گئے۔", roman: "Abbu tees saal isi cycle par daftar gaye.", english: "Dad went to office on this bicycle for thirty years." }] },
      { setting: "Same street, years later, evening", action: "Ali parks a new small car, Abbu looks surprised.",
        lines: [{ speaker: "Ali", text: "ابو، آج سے آپ پیدل نہیں جائیں گے۔", roman: "Abbu, aaj se aap paidal nahin jayenge.", english: "Dad, from today you won't walk." }] },
      { setting: "Inside the car", action: "Abbu touches the steering wheel, eyes wet, smiles.",
        lines: [{ speaker: "Abbu", text: "بیٹا، میری سائیکل آج بھی جیت گئی۔", roman: "Beta, meri cycle aaj bhi jeet gayi.", english: "Son, my bicycle still won today." }] },
    ],
  },
};

export function demoScript({ mode, scenes, aspect, language }) {
  const s = JSON.parse(JSON.stringify(SAMPLES[mode] || SAMPLES.funny));
  const looks = Object.fromEntries(s.characters.map((c) => [c.name, c.look]));
  s.scenes = s.scenes.slice(0, scenes).map((sc, i) => {
    const line = sc.lines[0];
    const who = looks[line.speaker] ? `${line.speaker} (${looks[line.speaker]})` : line.speaker;
    const spoken = language === "english" ? line.english : line.text;
    return {
      n: i + 1, ...sc,
      video_prompt: `Photorealistic live-action ${aspect} video, natural lighting, shot on cinema camera. ${sc.setting}. ${sc.action} ${who} speaks in ${language === "english" ? "English" : "Urdu"}: "${spoken}". Realistic facial expressions and lip-sync, subtle handheld camera, no subtitles, no text on screen.`,
    };
  });
  s.captions = {
    youtube: `${s.title} #shorts`,
    instagram: `${s.hook} 😅 Tag someone!`,
    tiktok: `${s.hook}`,
    facebook: `${s.title}, share with your family ❤️`,
  };
  s.hashtags = ["#pakistan", "#urdu", "#desi", "#shorts", "#reels", "#viral"];
  s.demo = true;
  return s;
}
