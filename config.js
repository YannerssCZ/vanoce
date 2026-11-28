// ============================================================
//  NASTAVENÍ HRY – tady upravujete vše potřebné
// ============================================================
window.HRA_CONFIG = {
  // Kdy se hra otevře (do té doby běží odpočet). Formát: RRRR-MM-DDTHH:MM:SS+01:00
  START: "2026-12-24T19:00:00+01:00",

  // Název rozehrané hry. Pro zkoušení použijte např. "test1", na Vánoce "vanoce".
  // Změnou názvu začnete úplně novou hru od nuly.
  GAME_ID: "test5",

  // Pro vaše testování: adresa ...?test=skritek přeskočí odpočet.
  TEST_KEY: "skritek",

  // Smazání postupu hry: adresa ...?reset=mistera-reset
  RESET_KEY: "mistera-reset",

  // Hráči: každý má v SMS vlastní odkaz ...?h=KÓD (kódy jsou v NAVOD.md).
  // Tady jsou kódy jen zašifrované, aby si je nikdo nepřečetl.
  // role "dite" = dědic (smí vzít lampu a otevřít truhlu), "dospely" = strážce rodu.
  // kus = který kousek nápovědy hráč vidí (děti 0 a 1).
  HRACI: {
    "e4f4797e6248e30dce39482732b9a88e84f347a9ab240b080092de7f4d17f881": { role: "dite",    kus: 0 },
    "a8e7fa4a083d8d1e7343de3bee0eb92bdc80269099bdb201e8f3fcfd6c9a2f22": { role: "dite",    kus: 1 },
    "6b79da492250a43a5cf4595e6adb160fd50f476ba1b3bd8fffd04956fcbe1070": { role: "dospely", kus: 2 },
    "8d325da936814dfa5e0ac4890d676ec0905b6b6b387515c51a9b08ff7e9f0e4e": { role: "dospely", kus: 3 }
  },

  // Text na úvodní obrazovce s odpočtem
  PRANI: "Veselé Vánoce! 🎄",

  // Připojení k Firebase (návod v NAVOD.md). Dokud je zde null, hra běží
  // v testovacím režimu – synchronizuje se jen mezi okny jednoho prohlížeče.
  firebase: {
    apiKey: "AIzaSyB-lq36jf-z8-v5UhCrrF5ihI6Mesoc4LE",
    authDomain: "zamcene-sidlo.firebaseapp.com",
    databaseURL: "https://zamcene-sidlo-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "zamcene-sidlo",
    appId: "1:143029221170:web:573e33151f61fba5ac492b"
  }
};
