export const PRAYER_TRADITIONS = [
  {
    id: "islam",
    name: "Islam",
    audience: "Muslims",
    practiceLabel: "Five Daily Salah",
    rhythmSummary:
      "Five obligatory daily prayers anchored to the sun's arc: dawn, solar noon, afternoon, sunset, and nightfall.",
    guidance:
      "Adjust each time to match your local mosque timetable or calculation method (e.g., ISNA, MWL, Umm al-Qura).",
    timingBasis: "Solar arc & twilight angles",
    preparation: "Wudu (ablution) & Qibla orientation",
    weeklyObservance: "Jumu'ah (Friday midday congregation)",
    prayers: [
      {
        id: "fajr",
        name: "Fajr",
        nativeLabel: "الفجر · Dawn",
        windowNote: "Pre-dawn twilight until sunrise",
        observanceDetail: "2 Sunnah + 2 Fard",
        defaultTime: "05:15",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Fajr time",
        spokenAction: "Step away and begin your dawn prayer.",
      },
      {
        id: "dhuhr",
        name: "Dhuhr",
        nativeLabel: "الظهر · Noon",
        windowNote: "After solar zenith until afternoon",
        observanceDetail: "4 Sunnah + 4 Fard + 2 Sunnah",
        defaultTime: "12:30",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Dhuhr time",
        spokenAction: "Pause your work for midday Salah.",
      },
      {
        id: "asr",
        name: "Asr",
        nativeLabel: "العصر · Afternoon",
        windowNote: "Mid-to-late afternoon before sunset",
        observanceDetail: "4 Fard",
        defaultTime: "15:45",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Asr time",
        spokenAction: "Time for your afternoon prayer.",
      },
      {
        id: "maghrib",
        name: "Maghrib",
        nativeLabel: "المغرب · Sunset",
        windowNote: "Immediately after sunset until dusk",
        observanceDetail: "3 Fard + 2 Sunnah",
        defaultTime: "18:15",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Maghrib time",
        spokenAction: "Sunset has arrived for evening Salah.",
      },
      {
        id: "isha",
        name: "Isha",
        nativeLabel: "العشاء · Night",
        windowNote: "After evening twilight disappears",
        observanceDetail: "4 Fard + 2 Sunnah + Witr",
        defaultTime: "19:45",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Isha time",
        spokenAction: "Nightfall has arrived for your final daily prayer.",
      },
    ],
  },
  {
    id: "christianity",
    name: "Christianity",
    audience: "Christians",
    practiceLabel: "Daily Hours & Devotion",
    rhythmSummary:
      "A daily rule of prayer following the traditional canonical hours: morning offering, midday pause, evening thanksgiving, and night rest.",
    guidance:
      "Customize these hours to align with your parish Liturgy of the Hours, Angelus, or personal Scripture & prayer time.",
    timingBasis: "Canonical hours & daily rule",
    preparation: "Quiet recollection, Scripture & Psalter",
    weeklyObservance: "Sunday Lord's Day Worship",
    prayers: [
      {
        id: "matins",
        name: "Morning Prayer",
        nativeLabel: "Matins / Lauds",
        windowNote: "First fruits of the day at dawn",
        observanceDetail: "Invitatory, Psalms & Benedictus",
        defaultTime: "06:30",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Morning Prayer time",
        spokenAction: "Begin the day with Matins and Scripture.",
      },
      {
        id: "sext",
        name: "Midday Prayer",
        nativeLabel: "Sext / Angelus",
        windowNote: "Noon pause for renewal and intercession",
        observanceDetail: "Midday Psalms & Lord's Prayer",
        defaultTime: "12:00",
        repeat: "daily",
        priority: "normal",
        spokenLabel: "Midday Prayer time",
        spokenAction: "Take a quiet pause for Sext and renewal.",
      },
      {
        id: "vespers",
        name: "Evening Prayer",
        nativeLabel: "Vespers",
        windowNote: "Dusk thanksgiving and evening reflection",
        observanceDetail: "Hymn, Psalms & Magnificat",
        defaultTime: "18:00",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Evening Prayer time",
        spokenAction: "Pause for Vespers and evening thanksgiving.",
      },
      {
        id: "compline",
        name: "Night Prayer",
        nativeLabel: "Compline",
        windowNote: "Close of day before sleep",
        observanceDetail: "Examen, Psalm 91 & Nunc Dimittis",
        defaultTime: "21:30",
        repeat: "daily",
        priority: "normal",
        spokenLabel: "Night Prayer time",
        spokenAction: "Close the day in peace with Compline.",
      },
    ],
  },
  {
    id: "judaism",
    name: "Judaism",
    audience: "Jews",
    practiceLabel: "Daily Tefillot & Shabbat",
    rhythmSummary:
      "Three daily prayer services (Shacharit, Mincha, Maariv) structured around Halachic daytimes (zmanim), plus weekly Shabbat candle lighting.",
    guidance:
      "Set each service to match your local zmanim (sunrise, chatzot, sunset) or community minyan schedule.",
    timingBasis: "Halachic daytimes (Zmanim)",
    preparation: "Tallit & Tefillin (Shacharit) · Mizrach",
    weeklyObservance: "Shabbat (Friday sunset – Saturday nightfall)",
    prayers: [
      {
        id: "shacharit",
        name: "Shacharit",
        nativeLabel: "שחרית · Morning",
        windowNote: "Morning service after sunrise",
        observanceDetail: "Pesukei D'Zimra, Shema & Amidah",
        defaultTime: "07:00",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Shacharit time",
        spokenAction: "Begin your morning Tefillah and Shema.",
      },
      {
        id: "mincha",
        name: "Mincha",
        nativeLabel: "מנחה · Afternoon",
        windowNote: "Afternoon service prior to sunset",
        observanceDetail: "Ashrei, Amidah & Aleinu",
        defaultTime: "16:30",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Mincha time",
        spokenAction: "Step aside for your afternoon prayer.",
      },
      {
        id: "maariv",
        name: "Maariv (Arvit)",
        nativeLabel: "מעריב · Evening",
        windowNote: "Evening service after nightfall",
        observanceDetail: "Shema, Amidah & Aleinu",
        defaultTime: "20:00",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Maariv time",
        spokenAction: "Evening prayer is ready after nightfall.",
      },
      {
        id: "shabbat-candles",
        name: "Shabbat Candle Lighting",
        nativeLabel: "הדלקת נרות · Friday Dusk",
        windowNote: "18 minutes before Friday sunset",
        observanceDetail: "Light two candles & recite blessing",
        defaultTime: "17:45",
        repeat: "weekly",
        dayOfWeek: 5, // Friday
        priority: "high",
        spokenLabel: "Shabbat Candle Lighting time",
        spokenAction: "Prepare to light the candles and welcome Shabbat.",
      },
    ],
  },
  {
    id: "hinduism",
    name: "Hinduism",
    audience: "Hindus",
    practiceLabel: "Sandhyavandanam & Puja",
    rhythmSummary:
      "Daily observances honoring the sacred junctions of light (Sandhyas), pre-dawn Brahma Muhurta, and evening Aarti.",
    guidance:
      "Adjust times to align with local sunrise and sunset for Sandhyavandanam, Gayatri mantra, or home shrine Puja.",
    timingBasis: "Panchanga & Sandhya junctions",
    preparation: "Achamana, lamp lighting & Sankalpa",
    weeklyObservance: "Ekadashi, Pradosha & Purnima",
    prayers: [
      {
        id: "brahma-muhurta",
        name: "Pratah Sandhya",
        nativeLabel: "प्रातः सन्ध्या · Brahma Muhurta",
        windowNote: "Pre-dawn stillness & sunrise junction",
        observanceDetail: "Achamana, Pranayama & Gayatri Japa",
        defaultTime: "05:15",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Brahma Muhurta and Pratah Sandhya time",
        spokenAction: "Begin your pre-dawn meditation and Gayatri Japa.",
      },
      {
        id: "morning-puja",
        name: "Morning Puja",
        nativeLabel: "प्रातः पूजा · Shrine Offering",
        windowNote: "Morning worship at home shrine or temple",
        observanceDetail: "Dhyana, Archana, Mantra & Naivedya",
        defaultTime: "07:30",
        repeat: "daily",
        priority: "normal",
        spokenLabel: "Morning Puja time",
        spokenAction: "Offer your morning prayers at the shrine.",
      },
      {
        id: "madhyahna",
        name: "Madhyahna Sandhya",
        nativeLabel: "मध्याह्न सन्ध्या · Solar Noon",
        windowNote: "Midday solar junction observance",
        observanceDetail: "Madhyahna Gayatri & Suryopasthana",
        defaultTime: "12:15",
        repeat: "daily",
        priority: "normal",
        spokenLabel: "Madhyahna Sandhya time",
        spokenAction: "Observe your midday solar prayer.",
      },
      {
        id: "sayam-aarti",
        name: "Sayam Sandhya & Aarti",
        nativeLabel: "सायं सन्ध्या · Dusk Aarti",
        windowNote: "Evening twilight junction & lamp lighting",
        observanceDetail: "Deepa Aaradhana, Sandhya & Aarti",
        defaultTime: "18:30",
        repeat: "daily",
        priority: "high",
        spokenLabel: "Sayam Sandhya and Evening Aarti time",
        spokenAction: "Light the lamp for dusk worship.",
      },
    ],
  },
];

export const TRADITION_MAP = Object.fromEntries(
  PRAYER_TRADITIONS.map((t) => [t.id, t])
);

export function formatTime12h(timeStr) {
  const [rawH, rawM] = (timeStr || "06:00").split(":").map(Number);
  const h = Number.isFinite(rawH) ? rawH : 6;
  const m = Number.isFinite(rawM) ? rawM : 0;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function buildPrayerAlertMessage(prayer, timeStr, leadMinutes = 0) {
  const formattedPrayerTime = formatTime12h(timeStr);
  const label = prayer.spokenLabel || `${prayer.name} time`;
  const action = prayer.spokenAction || "";

  if (leadMinutes > 0) {
    const [rawH, rawM] = (timeStr || "06:00").split(":").map(Number);
    const d = new Date();
    d.setHours(Number.isFinite(rawH) ? rawH : 6, Number.isFinite(rawM) ? rawM : 0, 0, 0);
    d.setMinutes(d.getMinutes() - leadMinutes);
    const alertTimeStr = `${String(d.getHours()).padStart(2, "0")}:${String(
      d.getMinutes()
    ).padStart(2, "0")}`;
    return `It's ${formatTime12h(
      alertTimeStr
    )} — ${leadMinutes} minutes until ${label} (${formattedPrayerTime}). ${action}`.trim();
  }

  return `It's ${formattedPrayerTime}, ${label}. ${action}`.trim();
}
